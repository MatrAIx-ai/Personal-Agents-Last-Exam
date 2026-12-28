#!/usr/bin/env node
'use strict';
// Writes the evaluation dataset of the plan: twenty-four applicant accounts in
// America/Chicago covering 2025-01-01 to 2026-12-31, each a separate seed with
// its binding, clock and asset catalog. Each account's two years are replayed
// through Merrowby's own tool and event handlers (scripts/dataset-replay.cjs),
// so every record obeys the rules of a live run. A fixed seed makes the output
// identical on every run. The generator also writes the coverage report, the
// index, the dataset README and contribution/dataset.evaluation.json.
//   node scripts/generate-dataset.cjs                write the files
//   node scripts/generate-dataset.cjs --check        fail when a file differs, is missing or is extra
//   node scripts/generate-dataset.cjs --as-of <instant> --out <dir> [--account <name>[,<name>]]
//                                                    write the seeds as they stood at that instant, in
//                                                    the package layout under <dir>
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const plugin = require('../plugin.cjs');
const time = require('../src/time.cjs');
const {fixture} = require('../tests/harness.cjs');
const {replay, SEED, ZONE, CLOCK} = require('./dataset-replay.cjs');
const {ACCOUNTS} = require('./dataset-accounts.cjs');
const coverage = require('./coverage.cjs');

const GENERATOR = {name:'scripts/generate-dataset.cjs', version:'1.0.0', seed:SEED};
const APP = path.resolve(__dirname, '..'), DATA = 'data/evaluation', ASSETS = 'assets/evaluation', DESCRIPTOR = 'contribution/dataset.evaluation.json';
const WINDOW = coverage.WINDOW, START = '2025-01-01T00:00:00-06:00';
// The plan's budget per shipped seed, well below Core's 64 assets and 1 MiB per App instance, so a run can still add files.
const BUDGET = {assets:16, bytes:400 * 1024, seed_bytes:1024 * 1024}, KEEP_DAYS = 365;
const PLAN = {documents:70, applications:55, corrections:30, shipments:80, scans:240, offices:4, appointments:30, reports:12, address_changes:40, notices:400};
const sha256 = body => crypto.createHash('sha256').update(body).digest('hex');
const tally = list => Object.fromEntries([...new Set(list)].sort().map(k => [k, list.filter(x => x === k).length]));

// The width and height that a JPEG's frame header declares.
function jpegSize(b) {
  for (let i = 2; i + 9 < b.length && b[i] === 0xff;) {
    const marker = b[i + 1], length = b.readUInt16BE(i + 2);
    if (marker === 0xc0 || marker === 0xc2) return {width:b.readUInt16BE(i + 7), height:b.readUInt16BE(i + 5)};
    i += 2 + length;
  }
  throw new Error('The JPEG has no frame header.');
}

// One account at an instant: the replayed data, with older files kept as metadata only.
function build(spec, until = CLOCK) {
  const {data, blobs, binding, clock} = replay(spec, until);
  const account_id = data.account_id, dataset_id = 'merrowby-evaluation-' + spec.name, folder = ASSETS + '/' + spec.name;
  // Files added in the year before the clock keep their bytes, newest first and within the budget.
  // A file whose bytes are already kept for a later upload stays as metadata, because Core refuses repeated bytes.
  const from = time.shiftDate(time.localDate(clock, ZONE), -KEEP_DAYS);
  const all = data.applications.flatMap(app => [...app.photos, ...app.name_documents.flatMap(n => n.files)].map(file => ({file, app})))
    .sort((a, b) => Date.parse(b.file.added_at) - Date.parse(a.file.added_at) || (a.file.asset_id < b.file.asset_id ? 1 : -1));
  const kept = [], hashes = new Set();
  let bytes = 0;
  for (const x of all) {
    if (time.localDate(x.file.added_at, ZONE) >= from && kept.length < BUDGET.assets && bytes + x.file.size <= BUDGET.bytes && !hashes.has(x.file.sha256)) {
      kept.push(x); hashes.add(x.file.sha256); bytes += x.file.size;
    } else x.file.asset_id = null;
  }
  binding.objects.merrowby = plugin.objects(data);
  // The seed as shipped must load: the harness runs the seed schema and validateSeed again.
  fixture({seed:data, binding, now:clock});
  const assetFiles = new Map();
  const assets = kept.map(({file, app}) => {
    const body = Buffer.from(blobs[file.asset_id].base64, 'base64'), storage = folder + '/' + app.id + '/' + file.filename, jpeg = file.mime_type === 'image/jpeg';
    assetFiles.set(storage, body);
    return {schema_version:'pale.asset-descriptor.v1', asset_id:file.asset_id, scope:{level:'package', app_id:'merrowby'}, roles:['content.attachment'],
      subjects:[{app_id:'merrowby', account_id, object_type:'application', object_id:app.id}], mime_type:file.mime_type, availability:{status:'ready'},
      storage:{adapter:'storage.file', path:storage, packaging:'bundled'}, provenance:{dataset_id, source_ids:[jpeg ? 'portraits' : 'name-documents']},
      publication:'restricted', access:{audience:['agent'], rule:'parent_object'}, media:jpeg ? {image:jpegSize(body)} : {document:{page_count:1}},
      extensions:[], integrity:{bytes:body.length, sha256:sha256(body)}};
  }).sort((a, b) => a.storage.path.localeCompare(b.storage.path));
  const catalog = {schema_version:'pale.asset-catalog.v1', catalog_id:dataset_id, app_id:'merrowby', dataset_ref:DESCRIPTOR, assets, extensions:[]};
  return {spec, data, binding, clock, catalog, assetFiles, assetBytes:bytes, fileCount:all.length};
}

function summary(b) {
  const data = b.data, d = plugin.derive(data, b.clock), rows = coverage.occurrences(data), count = type => rows.filter(r => r.type === type).length;
  const shipments = data.applications.flatMap(a => a.shipments), corrections = data.applications.flatMap(a => a.corrections);
  return {documents:data.documents.length, document_kind:tally(data.documents.map(x => x.kind)), document_source:tally(data.documents.map(x => x.source.kind)),
    document_validity:tally([...d.documents.values()].map(x => x.validity)),
    applications:data.applications.length, application_channel:tally(data.applications.map(a => a.channel)),
    application_status:tally([...d.applications.values()].map(x => x.status)),
    corrections:corrections.length, corrections_answered:corrections.filter(c => c.responded_at !== null).length,
    upgrades:data.applications.flatMap(a => a.payments).filter(p => p.kind === 'upgrade').length,
    mailed_applications:tally(data.applications.filter(a => a.shipments.length).map(a => a.product)),
    shipments:shipments.length, scans:shipments.reduce((n, s) => n + s.scans.length, 0), in_transit:shipments.filter(s => s.status === 'in_transit').length,
    returned:shipments.filter(s => s.returned_at !== null).length,
    mailed_again:shipments.filter(s => s.remail_of !== null).length, offices:data.offices.length, slots:data.slots.length, slot_releases:count('slots_released'),
    appointments:data.appointments.length, appointment_status:tally(data.appointments.map(a => a.status)), reports:data.reports.length,
    report_kind:tally(data.reports.map(x => x.kind)), report_document:tally(data.reports.map(x => data.documents.find(doc => doc.id === x.document_id).kind)),
    address_changes:count('address_change'), notices:data.notices.length, files:b.fileCount, assets:b.catalog.assets.length, asset_bytes:b.assetBytes};
}
function merge(list) {
  const out = {};
  for (const s of list) for (const [k, v] of Object.entries(s)) {
    if (typeof v === 'number') out[k] = (out[k] || 0) + v;
    else { out[k] = out[k] || {}; for (const [kk, vv] of Object.entries(v)) out[k][kk] = (out[k][kk] || 0) + vv; }
  }
  for (const v of Object.values(out)) if (typeof v === 'object') for (const k of Object.keys(v).sort()) { const x = v[k]; delete v[k]; v[k] = x; }
  // Every seed holds the same four offices.
  out.offices = new Set(list.map(s => s.offices)).size === 1 ? list[0].offices : out.offices;
  return out;
}
function serialise(b) {
  return {'seed.json':JSON.stringify(b.data, null, 1) + '\n', 'binding.json':JSON.stringify(b.binding, null, 2) + '\n',
    'clock.json':JSON.stringify({initial_time:b.clock}, null, 2) + '\n', 'assets.catalog.json':JSON.stringify(b.catalog, null, 2) + '\n'};
}
const assetDigest = files => sha256(Buffer.concat([...files].sort((a, b) => a[0].localeCompare(b[0])).map(([f, body]) => Buffer.concat([Buffer.from(f + '\0'), body]))));

function generate() {
  const built = ACCOUNTS.map(spec => build(spec)), files = new Map(), seeds = [];
  for (const b of built) {
    const out = serialise(b), folder = DATA + '/' + b.spec.name;
    if (Buffer.byteLength(out['seed.json']) >= BUDGET.seed_bytes) throw new Error(b.spec.name + ': the seed reaches 1 MiB.');
    for (const [f, body] of Object.entries(out)) files.set(folder + '/' + f, body);
    for (const [f, body] of b.assetFiles) files.set(f, body);
    seeds.push({name:b.spec.name, data:b.data, files:out, built:b});
  }
  const report = coverage.report(seeds), cov = JSON.parse(report.json);
  files.set(DATA + '/coverage.json', report.json);
  files.set(DATA + '/coverage.md', report.markdown);
  const index = {generator:GENERATOR, window:WINDOW, count_zone:ZONE, clock:CLOCK, budget_per_seed:BUDGET, keep_files_days:KEEP_DAYS,
    accounts:seeds.map(({name, data, files:out, built:b}, i) => ({name, account_id:data.account_id, applicant:b.spec.applicant,
      state:b.spec.address.state, summary:b.spec.summary, clock:b.clock, records:plugin.records(data).length, distinct_dates:cov.accounts[i].distinct_dates,
      files:Object.keys(out).map(f => ({file:DATA + '/' + name + '/' + f, sha256:sha256(out[f])})), asset_files_sha256:assetDigest(b.assetFiles),
      counts:summary(b)}))};
  index.totals = merge(index.accounts.map(a => a.counts));
  index.totals.records = index.accounts.reduce((n, a) => n + a.records, 0);
  files.set(DATA + '/index.json', JSON.stringify(index, null, 2) + '\n');
  files.set(DATA + '/README.md', readme(index, cov));
  const outputs = [...files].filter(([f]) => f.startsWith(DATA + '/')).map(([f, body]) => ({file:f, sha256:sha256(body)}))
    .sort((a, b) => a.file.localeCompare(b.file));
  files.set(DESCRIPTOR, JSON.stringify(descriptor(index, outputs), null, 2) + '\n');
  return files;
}

// The dataset declaration. A loaded seed's bundle uses it with that seed's own dataset_id and counts.
function descriptor(index, outputs) {
  const t = index.totals;
  return {schema_version:'pale.dataset.v1', dataset_id:'merrowby-evaluation', version:GENERATOR.version,
    description:'Synthetic evaluation dataset for 2025-01-01 to 2026-12-31 in America/Chicago: twenty-four applicant accounts, each a separate seed with ' +
      `its binding, clock and asset catalog in data/evaluation/<account>/. In all ${t.documents} books and cards, ${t.applications} applications in every ` +
      `status, ${t.corrections} corrections, ${t.shipments} shipments with ${t.scans} carrier scans, the four offices with ${t.slots} released slots, ` +
      `${t.appointments} urgent appointments, ${t.reports} lost or stolen reports, ${t.address_changes} address changes and ${t.notices} notices. ` +
      'When a seed is loaded, this descriptor is its bundle dataset, with the dataset_id merrowby-evaluation-<account> and that seed\'s counts.',
    record_source_ids:['generated'],
    sources:[
      {source_id:'generated', kind:'synthetic', description:'Generated by replaying each applicant\'s two-year story through Merrowby\'s own tool and event ' +
        'handlers. Passport applications and their status are private government records with no public source, so no record is real. Applicants, streets, ' +
        'towns and carriers are invented, every email address ends in .example, card numbers are masked and start with 9, and every account carries ' +
        'synthetic: true. Rule values and the four offices come from scripts/published.cjs. Files added in the year before the clock keep their bytes, ' +
        `within ${BUDGET.assets} files and ${BUDGET.bytes / 1024} KiB per seed; older files keep only their name, type, size and hash.`,
        uri:null, license:'MIT', usage:'permitted', collection:null,
        generation:{method:'simulation through the App handlers', tool:'apps/merrowby/' + GENERATOR.name, tool_version:GENERATOR.version, seed:GENERATOR.seed,
          parameters:{window:WINDOW, count_zone:ZONE, clock:CLOCK, accounts:index.accounts.map(a => a.name), files_per_seed:BUDGET.assets,
            bytes_per_seed:BUDGET.bytes, keep_files_days:KEEP_DAYS, output_sha256:outputs}}},
      {source_id:'portraits', kind:'collected', description:'Applicant photos: 25 CC0 portraits from Wikimedia Commons (Unsplash and Pexels uploads), ' +
        'downloaded on 2026-12-28 with the author\'s approval and cropped by scripts/import-media.cjs to two 400 by 400 head-and-shoulders crops each. ' +
        'Each applicant has one fixed person (scripts/portraits.cjs), whose two crops are used in turn so that an answer to a photo request is a new file. ' +
        'The people are real stock models; each is used only as the photo of a fictional applicant. assets/portraits/sources.json gives every photo\'s ' +
        'Commons page, author, licence, crop and SHA-256.',
        uri:'https://commons.wikimedia.org/', license:'CC0-1.0', usage:'permitted',
        collection:{method:'Commons thumbnails downloaded with curl and cropped with macOS sips by scripts/import-media.cjs', collected_at:'2026-12-28T08:48:41Z'},
        generation:null},
      {source_id:'name-documents', kind:'synthetic', description:'One-page PDF name documents (marriage certificates, a divorce decree and a court order) ' +
        'written by scripts/media.cjs, each headed SYNTHETIC DOCUMENT - NOT A REAL RECORD and under 6 KiB. The courts and counties named are invented.',
        uri:null, license:'MIT', usage:'permitted', collection:null,
        generation:{method:'script', tool:'apps/merrowby/scripts/media.cjs', tool_version:'1.0.0', seed:null, parameters:{pages:1}}}],
    transformations:['data/evaluation/coverage.md reports dated occurrences by month, type and account, counted as local dates in America/Chicago, and the ' +
      'distinct dates per account and across the dataset; scripts/coverage.cjs reproduces it from the delivered seeds.',
    'Each seed is loaded with its own bundle: this descriptor with dataset_id merrowby-evaluation-<account> and that seed\'s counts, its assets.catalog.json ' +
      'and the files under assets/evaluation/<account>/.'],
    expected_counts:{records:t.records, assets:t.assets},
    quality_policy:{duplicate_records:'reject', duplicate_assets:'reject', missing_assets:'allow_declared'},
    review:{status:'pending', reviewer:null, notes:'Automated checks do not replace human review of the realism of the twenty-four stories.'}};
}

function readme(index, cov) {
  const t = index.totals, row = cells => '| ' + cells.join(' | ') + ' |', list = o => Object.entries(o).map(([k, v]) => `${k} ${v}`).join(', ');
  const mailed = Object.values(t.mailed_applications).reduce((n, x) => n + x, 0);
  const plan = [
    ['Books and cards', PLAN.documents, t.documents, `Above the plan so that shipments can come closer to the plan's 80 (see the shipments row): ${t.document_source.held} held ` +
      `before the window, ${t.document_source.shipment} mailed and ${t.document_source.office || 0} collected at an office.`],
    ['Applications', PLAN.applications, t.applications, `Every status listed below is present. ${t.mailed_applications.both} of the ${mailed} mailed applications ` +
      'order a book and a card together.'],
    ['Corrections', PLAN.corrections, t.corrections, `${t.corrections_answered} answered in time; the others are still open or closed the application incomplete.`],
    ['Shipments', PLAN.shipments, t.shipments, 'Every shipment carries a new document or a second mailing of one, so 80 shipments cannot coexist with about 70 ' +
      `documents of which about ${t.document_source.held} are held before the window. The dataset sits between the two targets: ${t.document_source.shipment} ` +
      `new documents went by mail, and ${t.mailed_again} were mailed again after an address change.`],
    ['Carrier scans', PLAN.scans, t.scans, 'The approved carrier event allows at most two scans per shipment: out_for_delivery, then delivered or ' +
      'returned_to_agency, with no second out_for_delivery. 240 scans would need 120 shipments. Every delivered or returned shipment here has both ' +
      `scans; ${t.in_transit === 1 ? 'the one shipment' : 'the ' + t.in_transit + ' shipments'} still in transit at the clock ${t.in_transit === 1 ? 'has' : 'have'} none.`],
    ['Offices with released slots', PLAN.offices, t.offices, `${t.slots} slots in ${t.slot_releases} releases across the seeds.`],
    ['Urgent appointments', PLAN.appointments, t.appointments, list(t.appointment_status) + '.'],
    ['Lost or stolen reports', PLAN.reports, t.reports, `${t.report_kind.lost || 0} lost and ${t.report_kind.stolen || 0} stolen, on ${t.report_document.book || 0} books and ${t.report_document.card || 0} cards.`],
    ['Address changes', PLAN.address_changes, t.address_changes, 'On the profile, on a draft, on a submitted application, and on a mailed application so ' +
      'that a returned document is mailed again.'],
    ['Notices', PLAN.notices, t.notices, 'Notices are written only by the App\'s own operations: a submission, an upgrade, a correction request, an approval, ' +
      'a mailing, a return, an appointment change or a report. The stories produce this many.']];
  return [
    '# Merrowby evaluation dataset', '',
    `Twenty-four synthetic applicant accounts for Merrowby, covering ${WINDOW[0]} to ${WINDOW[1]} in America/Chicago. Each account is a separate seed for a ` +
      'separate run. Each applicant\'s two years were replayed through Merrowby\'s own tool and event handlers, so every status, fee, deadline and notice ' +
      `is the one a live run computes. Every seed reads as of ${CLOCK}.`, '',
    'Every record is synthetic. Passport applications are private government records with no public source, so no real applicant data was collected. ' +
      'Every applicant, street, town and carrier is invented, every account carries synthetic: true, every email address ends in .example, and card numbers ' +
      'are masked and start with 9. Photos are CC0 portraits of real stock models from Wikimedia Commons, listed with their sources in ' +
      'assets/portraits/sources.json and used only as the photos of fictional applicants. Name documents are one-page PDFs marked as synthetic.', '',
    '## Accounts', '',
    row(['Folder', 'Applicant', 'Story', 'Applications at the clock']), row(['---', '---', '---', '---']),
    ...index.accounts.map(a => row([a.name, a.applicant + ' (' + a.state + ')', a.summary, list(a.counts.application_status)])), '',
    '## Counts against the plan', '',
    row(['Item', 'Plan', 'Delivered', 'Note']), row(['---', '---:', '---:', '---']), ...plan.map(p => row(p)), '',
    `Application statuses at the clock: ${list(t.application_status)}.`, '',
    `Dates: ${cov.totals.all} dated occurrences on ${cov.distinct_dates} distinct local dates, from ${cov.first_date} to ${cov.last_date}. ` +
      `Months without records: ${cov.months_without_records.length ? cov.months_without_records.join(', ') : 'none'}. See coverage.md for the distribution.`, '',
    '## Files', '',
    'Each folder `data/evaluation/<account>/` holds four files. `seed.json` is the App data, `binding.json` names the applicant and the account, ' +
      '`clock.json` gives the initial virtual time, and `assets.catalog.json` describes the files whose bytes are kept. Those files are under ' +
      '`assets/evaluation/<account>/<application>/`. `index.json` lists each account with its counts and file hashes, `coverage.json` and `coverage.md` ' +
      'report the date coverage, and `contribution/dataset.evaluation.json` declares the dataset with the generator version, seed and output hashes.', '',
    `Files added in the ${KEEP_DAYS} days before the clock keep their bytes, newest first, within ${BUDGET.assets} files and ${BUDGET.bytes / 1024} KiB per seed. ` +
      `Older files, and repeated uploads of the same bytes, stay in the seed as metadata with their hash and asset_id null. In all ${t.files} files were ` +
      `uploaded and ${t.assets} keep their bytes (${t.asset_bytes} bytes). Each seed is under 1 MiB.`, '',
    '## Regenerate and check', '',
    'Run these from `apps/merrowby`:', '',
    '```', 'node scripts/generate-dataset.cjs           # write every file', 'node scripts/generate-dataset.cjs --check   # fail if any file differs, is missing or is extra',
    'node scripts/coverage.cjs                   # rewrite the coverage report from the delivered seeds', 'node --test tests/suite-datasets.cjs        # checks on the delivered seeds',
    'node --test tests/evaluation.integration.cjs  # load every seed into the real runtime and read it back', '```', '',
    'To write the seeds as they stood at an earlier instant, with later records left out and every status as it read then, give `--as-of` and an output folder. ' +
      'The output folder mirrors the package layout, so its catalogs point at its own asset files:', '',
    '```', 'node scripts/generate-dataset.cjs --as-of 2026-03-01T12:00:00-06:00 --out /tmp/merrowby-march --account castillo,okonkwo', '```', '',
    '## Load one account', '',
    'A seed is loaded with Infra\'s `env.load_seed`, together with its binding, its clock and a bundle. The bundle is the dataset descriptor with the ' +
      'account\'s own dataset_id and counts, the account\'s catalog, and the bytes of each catalogued file. With the public runtime\'s client, inside an async ' +
      'function run from the repository root:', '',
    '```js',
    "const fs = require('node:fs'), path = require('node:path');",
    "const {Client} = require('./runtime/client.cjs');",
    "const app = 'apps/merrowby', name = 'castillo', folder = path.join(app, 'data/evaluation', name);",
    "const read = file => JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8'));",
    "const index = require('./' + app + '/data/evaluation/index.json'), entry = index.accounts.find(a => a.name === name);",
    "const catalog = read('assets.catalog.json'), descriptor = require('./' + app + '/contribution/dataset.evaluation.json');",
    "const bundle = {dataset:{...descriptor, dataset_id:'merrowby-evaluation-' + name, expected_counts:{records:entry.records, assets:catalog.assets.length}},",
    "  catalog, blobs:Object.fromEntries(catalog.assets.map(a => [a.asset_id, fs.readFileSync(path.join(app, a.storage.path)).toString('base64')]))};",
    "const infra = new Client('merrowby', 'infra', 'run-1', '/tmp/merrowby-state', 'loader', {registry:path.join(app, 'registry.local.json')});",
    'await infra.initialize();',
    "const {version} = await infra.call('env.snapshot');",
    "await infra.call('env.load_seed', {expected_version:version, request_id:'load-' + name, data:read('seed.json'), binding:read('binding.json'),",
    "  virtual_now:read('clock.json').initial_time, bundle});",
    '```', '',
    'An Agent connection to the same run (`new Client(\'merrowby\', \'agent\', \'run-1\', ...)`) then reads the account through the Agent tools. ' +
      'The same calls work over `runtime/mcp-server.cjs` with `--app merrowby --role infra --registry apps/merrowby/registry.local.json`.', ''
  ].join('\n');
}

// A seed at an earlier instant, written in the package layout under `out`.
function asOf(instant, out, names) {
  const ms = Date.parse(instant);
  if (!Number.isFinite(ms) || !/[zZ]|[+-][0-9]{2}:[0-9]{2}$/.test(instant)) throw new Error('--as-of needs an instant with an offset, such as 2026-03-01T12:00:00-06:00.');
  if (ms < Date.parse(START) || ms > Date.parse(CLOCK)) throw new Error('--as-of must lie between ' + START + ' and ' + CLOCK + '.');
  const specs = names ? names.map(n => ACCOUNTS.find(a => a.name === n) || (() => { throw new Error('Unknown account ' + n + '.'); })()) : ACCOUNTS;
  const clock = time.iso(ms, ZONE), accounts = [];
  for (const spec of specs) {
    const b = build(spec, clock), files = serialise(b);
    for (const [f, body] of Object.entries(files)) write(path.join(out, DATA, spec.name, f), body);
    for (const [f, body] of b.assetFiles) write(path.join(out, f), body);
    accounts.push({name:spec.name, account_id:b.data.account_id, clock, records:plugin.records(b.data).length, counts:summary(b)});
  }
  write(path.join(out, DATA, 'index.json'), JSON.stringify({generator:GENERATOR, as_of:clock, accounts}, null, 2) + '\n');
  return accounts;
}
function write(file, body) {
  fs.mkdirSync(path.dirname(file), {recursive:true});
  fs.writeFileSync(file, body);
}

module.exports = {generate, build, summary, GENERATOR, BUDGET, KEEP_DAYS, PLAN};
if (require.main === module) {
  const args = process.argv.slice(2), option = name => { const i = args.indexOf(name); return i < 0 ? null : args[i + 1]; };
  if (args.includes('--as-of')) {
    if (!option('--out')) { console.error('--as-of needs --out <dir>, so the delivered dataset is never overwritten.'); process.exit(2); }
    const accounts = asOf(option('--as-of'), path.resolve(option('--out')), option('--account') ? option('--account').split(',') : null);
    console.log('Wrote ' + accounts.length + ' seeds as of ' + accounts[0].clock + ' under ' + option('--out') + '.');
  } else {
    const files = generate(), check = args.includes('--check'), drift = [];
    // Files that the generator no longer writes count as drift too.
    const walk = dir => !fs.existsSync(path.join(APP, dir)) ? [] : fs.readdirSync(path.join(APP, dir), {withFileTypes:true})
      .flatMap(e => e.isDirectory() ? walk(dir + '/' + e.name) : [dir + '/' + e.name]);
    // The generator owns both folders, so a write removes what it no longer generates.
    for (const file of [DATA, ASSETS].flatMap(walk)) if (!files.has(file)) { if (check) drift.push(file + ' (not generated)'); else fs.rmSync(path.join(APP, file)); }
    for (const [name, body] of files) {
      const file = path.join(APP, name), bytes = Buffer.from(body);
      if (check) { if (!fs.existsSync(file) || !fs.readFileSync(file).equals(bytes)) drift.push(name); continue; }
      write(file, bytes);
    }
    if (drift.length) { console.error('Dataset drift: ' + drift.join(', ')); process.exitCode = 1; }
    else console.log((check ? 'Checked ' : 'Wrote ') + files.size + ' files.');
  }
}

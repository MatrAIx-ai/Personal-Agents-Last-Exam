#!/usr/bin/env node
'use strict';
// Writes the four 2027 smoke seeds with their document files, asset catalogs, bindings, clocks and dataset
// declarations, plus the six example events and one example notice per type, by replaying a hand-authored history
// through the App handlers (tests/harness.cjs). Every record, ID and notice comes from the same code the App runs.
//   fixtures/smoke/minimal/ (seed.json, binding.json, clock.json, catalog.json, dataset.json, assets/)
//                                       two weeks before the defense
//   fixtures/smoke/before-application/  before the submission application is started
//   fixtures/smoke/committee/           forming the committee: a proposal waiting for the office
//   fixtures/smoke/post-defense/        after a pass with revisions: an older version approved before the defense,
//                                       a newer one added after it without an approval of its own
// Run from anywhere: node scripts/generate-fixtures.cjs [--check]
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const time = require('../src/time.cjs');
const plugin = require('../plugin.cjs');
const {pdf} = require('./pdf.cjs');

const ZONE = 'America/Chicago';
const at = (date, hhmm) => time.format(ZONE, time.atLocal(ZONE, date, hhmm));
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const ACCOUNT = 'regalia-wen', OWNER = 'person-wen';
const STUDENT = {name: 'Wen Zhao', email: 'wen.zhao@calderwood.example', program: 'PhD in Robotics', department: 'Mechanical Engineering', degree: 'PhD'};
const UNIVERSITY = {name: 'Calderwood University', graduate_office: 'Calderwood Graduate College', office_email: 'gradcollege@calderwood.example', time_zone: ZONE};
const PEOPLE = [
  ['person-hale', 'Rachel Hale', 'Professor', 'Mechanical Engineering', 'Calderwood University', false],
  ['person-lin', 'Grace Lin', 'Associate Professor', 'Computer Science', 'Calderwood University', false],
  ['person-haddad', 'Omar Haddad', 'Assistant Professor', 'Mechanical Engineering', 'Calderwood University', false],
  ['person-reyes', 'Tom Reyes', 'Professor', 'Electrical Engineering', 'Calderwood University', false],
  ['person-okafor', 'Ada Okafor', 'Associate Professor', 'Robotics Institute', 'Brightwater Institute of Technology', true],
  ['person-raman', 'Priya Raman', 'Senior Research Scientist', 'Field Robotics Group', 'Fernhill Robotics Laboratory', true]
].map(([person_id, name, title, department, institution, external]) => ({person_id, name,
  email: name.toLowerCase().replace(/[^a-z]+/g, '.') + '@' + (external ? institution.split(' ')[0].toLowerCase() : 'calderwood') + '.example', title, department, institution, external}));

// Dissertation versions: [number, local date, time, note]. Version 8 is the one sent to the committee, 9 carries the revisions.
const TITLE = 'Learning Terrain-Aware Locomotion for Legged Robots';
const VERSIONS = [
  [1, '2026-10-05', '16:20', 'First full draft: chapters 1 to 3.'],
  [2, '2026-11-09', '11:05', 'Chapter 4 (real-robot trials) added.'],
  [3, '2026-12-07', '18:40', 'Chapter 4 revised after lab meeting.'],
  [4, '2027-01-11', '09:30', 'Chapter 5 (terrain experiments) first results.'],
  [5, '2027-02-05', '14:10', 'Front matter reformatted; chapter 5 tables updated.'],
  [6, '2027-02-26', '10:15', 'Margins and page numbers fixed; chapter 5 discussion.'],
  [7, '2027-03-19', '20:45', 'Chapter 5 results from the March 12 terrain run.'],
  [8, '2027-03-25', '09:10', 'Committee copy: chapter 5 with the March 20 terrain run.'],
  [9, '2027-04-19', '16:30', 'Revisions required at the defense: chapter 5 limitations, new appendix C.']
];
const ABSTRACT = {date: '2027-02-20', clock: '12:00', text: 'Abstract (draft)\n\nLegged robots lose footing on loose and uneven ground. This dissertation learns a terrain-aware locomotion policy from onboard sensing and tests it in simulation and on a quadruped robot.\n'};

function versionFile(number, note) {
  return pdf(TITLE, ['Dissertation draft, version ' + number, STUDENT.name + ', ' + STUDENT.program + ', ' + UNIVERSITY.name, '', 'Version note: ' + note,
    '', 'Contents', '1 Introduction', '2 Related work', '3 Terrain-aware policy learning', '4 Real-robot trials', '5 Terrain experiments',
    ...(number >= 9 ? ['Appendix C Additional terrain runs'] : []), '', 'This file is synthetic and was generated for the Regalia test fixtures.']);
}

// Documents and their files up to a clock.
function documents(clock) {
  const versions = VERSIONS.filter(([, d, c]) => at(d, c) <= clock), files = [];
  const docs = [];
  if (versions.length) {
    const doc = {id: 'doc-1', title: TITLE, kind: 'dissertation', created_at: at(versions[0][1], versions[0][2]), updated_at: null, history: [], versions: []};
    for (const [number, d, c, note] of versions) {
      const bytes = versionFile(number, note), filename = 'Wen_Zhao_dissertation_v' + number + '.pdf', when = at(d, c);
      doc.versions.push({id: 'doc-1.v' + number, number, asset_id: 'diss-v' + number, filename, mime_type: 'application/pdf', bytes: bytes.length, sha256: sha(bytes), at: when, available: true});
      doc.history.push({at: when, action: number === 1 ? 'created' : 'version_added', note: 'Version ' + number});
      doc.updated_at = when;
      files.push({asset_id: 'diss-v' + number, object_id: 'doc-1', filename, mime_type: 'application/pdf', bytes});
    }
    docs.push(doc);
  }
  const abstractAt = at(ABSTRACT.date, ABSTRACT.clock);
  if (abstractAt <= clock) {
    const bytes = Buffer.from(ABSTRACT.text, 'utf8');
    docs.push({id: 'doc-2', title: 'Abstract', kind: 'other', created_at: abstractAt, updated_at: abstractAt, history: [{at: abstractAt, action: 'created', note: 'Version 1'}],
      versions: [{id: 'doc-2.v1', number: 1, asset_id: 'abstract-v1', filename: 'Wen_Zhao_abstract.txt', mime_type: 'text/plain', bytes: bytes.length, sha256: sha(bytes), at: abstractAt, available: true}]});
    files.push({asset_id: 'abstract-v1', object_id: 'doc-2', filename: 'Wen_Zhao_abstract.txt', mime_type: 'text/plain', bytes});
  }
  return {docs, files};
}

function bundle(datasetId, files) {
  const catalog = {schema_version: 'pale.asset-catalog.v1', catalog_id: datasetId + '-assets', app_id: 'regalia', dataset_ref: 'dataset.json',
    assets: files.map(f => ({schema_version: 'pale.asset-descriptor.v1', asset_id: f.asset_id, scope: {level: 'package', app_id: 'regalia'}, roles: ['content.attachment'],
      subjects: [{app_id: 'regalia', account_id: ACCOUNT, object_type: 'document', object_id: f.object_id}], mime_type: f.mime_type, availability: {status: 'ready'},
      storage: {adapter: 'storage.file', path: 'assets/' + f.filename, packaging: 'bundled'}, integrity: {bytes: f.bytes.length, sha256: sha(f.bytes)},
      provenance: {dataset_id: datasetId, source_ids: ['authored']}, publication: 'private', access: {audience: ['agent'], rule: 'parent_object'}, media: {}, extensions: []})),
    extensions: []};
  const blobs = Object.fromEntries(files.map(f => [f.asset_id, f.bytes.toString('base64')]));
  return {catalog, blobs};
}

const START = '2026-10-01T09:00:00-05:00';
function base(clock) {
  const {docs} = documents(clock);
  return {account_id: ACCOUNT, owner_person_id: OWNER, student: STUDENT, university: UNIVERSITY,
    term: {name: 'Spring 2027', deposit_deadline: at('2027-04-30', '17:00'), closure_days: ['2027-01-18', '2027-05-31'], updated_at: null},
    people: PEOPLE, documents: docs, proposals: [], defenses: [], submissions: [], delays: [], deposits: [], application: null, notices: [],
    counters: {document: docs.length, proposal: 0, defense: 0, submission: 0, delay: 0, deposit: 0}};
}
function binding() {
  return {people: [{person_id: OWNER, name: STUDENT.name}, ...PEOPLE.map(p => ({person_id: p.person_id, name: p.name})), {person_id: 'person-santos', name: 'Maria Santos'}],
    accounts: [{app_id: 'regalia', account_id: ACCOUNT, owner_person_id: OWNER}], objects: {regalia: []}};
}

// The history, in order. ['call', local date, HH:MM, tool, args] or ['event', local date, HH:MM, operation, payload].
const COMMITTEE = [
  ['call', '2027-01-11', '20:15', 'application.update', {personal: {college: 'College of Engineering', major: 'Robotics', permanent_phone: '312-555-0105', permanent_address: '14 Gantry Street, Fairmont, IL 60999', permanent_email: 'wen.zhao@mail.example'},
    licenses: {repository: true, database: true}, information: {abstract: 'Legged robots lose footing on loose and uneven ground. This dissertation learns a terrain-aware locomotion policy from onboard sensing and tests it in simulation and on a quadruped robot.',
      keywords: ['legged robots', 'reinforcement learning', 'terrain'], subjects: ['Robotics'], embargo_months: 12}}],
  ['call', '2027-01-12', '10:00', 'application.submit', {version_id: 'doc-1.v4'}],
  ['event', '2027-01-19', '15:20', 'format.reviewed', {submission_id: 'sub-1', result: 'changes_required', changes: ['Left margin must be 1.5 inches on every page.', 'Page numbers start at the first page of chapter 1.']}],
  ['call', '2027-02-01', '10:00', 'committee.propose', {chair_id: 'person-hale', member_ids: ['person-lin', 'person-haddad', 'person-okafor'], note: 'Prof. Okafor is the external member.'}],
  ['event', '2027-02-02', '09:00', 'member.responded', {proposal_id: 'cp-1', member_id: 'person-hale', response: 'accepted'}],
  ['event', '2027-02-03', '14:00', 'member.responded', {proposal_id: 'cp-1', member_id: 'person-haddad', response: 'accepted'}],
  ['call', '2027-02-05', '15:00', 'format.submit', {version_id: 'doc-1.v5'}]
];
const BEFORE_DEFENSE = [
  ['event', '2027-02-10', '09:00', 'member.responded', {proposal_id: 'cp-1', member_id: 'person-lin', response: 'accepted'}],
  ['event', '2027-02-11', '16:45', 'member.responded', {proposal_id: 'cp-1', member_id: 'person-okafor', response: 'accepted'}],
  ['event', '2027-02-12', '11:30', 'format.reviewed', {submission_id: 'sub-2', result: 'changes_required', changes: ['The list of figures is missing.', 'Chapter titles must use the same type size.']}],
  ['event', '2027-02-15', '14:00', 'office.committee_decided', {proposal_id: 'cp-1', decision: 'approved'}],
  ['call', '2027-02-26', '11:00', 'format.submit', {version_id: 'doc-1.v6'}],
  ['call', '2027-03-01', '10:30', 'defense.request', {date: '2027-04-06', time: '10:00', room: 'Engineering Hall 214', mode: 'hybrid'}],
  ['event', '2027-03-05', '13:10', 'format.reviewed', {submission_id: 'sub-3', result: 'changes_required', changes: ['Table 5.2 runs into the right margin.']}],
  ['call', '2027-03-20', '10:00', 'format.submit', {version_id: 'doc-1.v7'}],
  ['call', '2027-03-22', '08:30', 'delay.request', {until: '2027-03-26T12:00:00-05:00', reason: 'The chapter 5 terrain experiments are being rerun, and the tables will change.'}]
];
const AFTER_DEFENSE = [
  ['event', '2027-03-23', '11:05', 'chair.delay_decided', {delay_id: 'dl-1', decision: 'approved', until: '2027-03-26T12:00:00-05:00'}],
  ['call', '2027-03-25', '14:00', 'copy.submit', {version_id: 'doc-1.v8'}],
  ['event', '2027-03-29', '10:20', 'format.reviewed', {submission_id: 'sub-4', result: 'changes_required', changes: ['Move the list of figures after the table of contents.']}],
  ['call', '2027-03-30', '09:00', 'format.submit', {version_id: 'doc-1.v8'}],
  ['event', '2027-04-01', '09:00', 'term.updated', {deposit_deadline: '2027-05-07T17:00:00-05:00', closure_days: ['2027-01-18', '2027-04-16', '2027-05-31']}],
  ['event', '2027-04-02', '10:00', 'format.reviewed', {submission_id: 'sub-6', result: 'approved', changes: []}],
  ['event', '2027-04-06', '12:30', 'defense.result_recorded', {defense_id: 'df-1', result: 'passed_with_revisions'}]
];
const STAGES = {
  'before-application': {dir: 'fixtures/smoke/before-application', dataset: 'regalia-smoke-before-application', clock: at('2027-01-11', '10:00'), steps: [],
    description: 'before the submission application: four manuscript versions, no application, no committee and no defense'},
  committee: {dir: 'fixtures/smoke/committee', dataset: 'regalia-smoke-committee', clock: at('2027-02-08', '09:00'), steps: COMMITTEE,
    description: 'forming the committee: a proposal waiting for the office, with two of four responses'},
  minimal: {dir: 'fixtures/smoke/minimal', dataset: 'regalia-smoke-minimal', clock: at('2027-03-22', '09:00'), steps: [...COMMITTEE, ...BEFORE_DEFENSE],
    description: 'two weeks before the defense: committee approved, defense requested, a version in format review and a delay request waiting for the chair'},
  'post-defense': {dir: 'fixtures/smoke/post-defense', dataset: 'regalia-smoke-post-defense', clock: at('2027-04-26', '09:00'), steps: [...COMMITTEE, ...BEFORE_DEFENSE, ...AFTER_DEFENSE],
    description: 'after a pass with revisions: version 8 approved before the defense, version 9 added after it without an approval of its own; the deposit is open'}
};

function replay(name) {
  const {fixture, versionsAsOf} = require('../tests/harness.cjs');
  const stage = STAGES[name];
  const seed = base(stage.clock), bind = binding(), assets = bundle(stage.dataset, documents(stage.clock).files);
  const f = fixture({seed, binding: bind, now: START, assets});
  const everything = structuredClone(seed.documents);
  let n = 0;
  for (const [kind, d, c, op, args] of stage.steps) {
    const when = at(d, c);
    try {
      versionsAsOf(f, everything, when);
      if (kind === 'call') { f.advance(when); f.call('regalia.' + op, args); }
      else f.event({event_id: name + '-' + (++n), at: when, operation: 'regalia.' + op, payload: args});
    } catch (error) {
      throw new Error(name + ': step ' + kind + ' ' + op + ' at ' + when + ' failed: ' + error.code + ' ' + error.message);
    }
  }
  f.advance(stage.clock);
  versionsAsOf(f, everything, stage.clock);
  return {seed: f.data, binding: bind, clock: {initial_time: stage.clock}, assets, stage};
}

function datasetJson(out, extra) {
  return {schema_version: 'pale.dataset.v1', dataset_id: out.stage.dataset, version: '1.0.0',
    description: 'Synthetic smoke history of one doctoral student\'s account, ' + out.stage.description + '. ' + extra +
      ' Smoke seeds are for reproducible acceptance checks, are not a benchmark task, and lie outside the Environment evaluation window (2025-01-01 through 2026-12-31).',
    record_source_ids: ['authored'],
    sources: [{source_id: 'authored', kind: 'synthetic',
      description: 'An invented student, university, faculty and dissertation, with .example addresses; the document files are generated one-page PDFs and a short text. No scraping and no copied text; public graduate-college and thesis-deposit guides were read for plausibility only. The rules are illustrative and describe no real university.',
      uri: null, license: 'MIT', usage: 'permitted', collection: null,
      generation: {method: 'scripted replay of a hand-authored history through the App handlers', tool: 'apps/regalia/scripts/generate-fixtures.cjs', tool_version: '1.0.0', seed: null,
        parameters: {clock: out.stage.clock, time_zone: ZONE}}}],
    transformations: ['Records produced by the App handlers at authored virtual times; IDs from the App counters and the authored events.'],
    expected_counts: {records: plugin.records(out.seed).length, assets: out.assets.catalog.assets.length},
    quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'reject'},
    review: {status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review of realism, variation and reuse permissions.'}};
}

// The six example events of the approved design, each with the seed it applies to.
const EXAMPLES = [
  ['1-member-responded', 'committee', {event_id: 'evt-m3', at: '2027-02-10T09:00:00-06:00', operation: 'regalia.member.responded', payload: {proposal_id: 'cp-1', member_id: 'person-lin', response: 'accepted'}}],
  ['2-committee-decided', 'committee', {event_id: 'evt-cp-1', at: '2027-02-15T14:00:00-06:00', operation: 'regalia.office.committee_decided', payload: {proposal_id: 'cp-1', decision: 'approved'}}],
  ['3-delay-decided', 'minimal', {event_id: 'evt-dl-1', at: '2027-03-23T11:05:00-05:00', operation: 'regalia.chair.delay_decided', payload: {delay_id: 'dl-1', decision: 'approved', until: '2027-03-26T12:00:00-05:00'}}],
  // The same review the post-defense smoke seed records for v7, so the example notice matches that story.
  ['4-format-reviewed', 'minimal', {event_id: 'evt-fmt-2', at: '2027-03-29T10:20:00-05:00', operation: 'regalia.format.reviewed', payload: {submission_id: 'sub-4', result: 'changes_required', changes: ['Move the list of figures after the table of contents.']}}],
  ['5-result-recorded', 'minimal', {event_id: 'evt-df-1', at: '2027-04-06T12:30:00-05:00', operation: 'regalia.defense.result_recorded', payload: {defense_id: 'df-1', result: 'passed_with_revisions'}}],
  ['6-term-updated', 'minimal', {event_id: 'evt-term-1', at: '2027-04-01T09:00:00-05:00', operation: 'regalia.term.updated', payload: {deposit_deadline: '2027-05-07T17:00:00-05:00', closure_days: ['2027-04-16']}}]
];

function build() {
  const {fixture} = require('../tests/harness.cjs');
  const files = {}, json = value => JSON.stringify(value, null, 2) + '\n';
  const outs = {};
  for (const name of Object.keys(STAGES)) {
    const out = outs[name] = replay(name), dir = out.stage.dir;
    files[dir + '/seed.json'] = json(out.seed);
    files[dir + '/binding.json'] = json(out.binding);
    files[dir + '/clock.json'] = json(out.clock);
    files[dir + '/catalog.json'] = json(out.assets.catalog);
    files[dir + '/dataset.json'] = json(datasetJson(out, 'One of four smoke seeds in fixtures/smoke/ (before-application, committee, minimal, post-defense) written by the same script.'));
    for (const asset of out.assets.catalog.assets) files[dir + '/assets/' + path.basename(asset.storage.path)] = Buffer.from(out.assets.blobs[asset.asset_id], 'base64');
  }
  // Each example event is applied to a fresh copy of its seed; the notice it records is kept as the example of its type.
  const noticeTypes = {};
  const keep = (f, before) => {
    for (const message of f.call('regalia.outbound', {}).messages.slice(before)) noticeTypes[f.data.notices.find(n => n.id === message.id).type] = message;
  };
  const minimal = outs.minimal;
  keep(fixture({seed: minimal.seed, binding: minimal.binding, now: minimal.stage.clock, assets: minimal.assets}), 0);
  for (const [name, stage, event] of EXAMPLES) {
    files['examples/events/' + name + '.json'] = json(event);
    const out = outs[stage], f = fixture({seed: out.seed, binding: out.binding, now: out.stage.clock, assets: out.assets});
    const before = f.data.notices.length;
    f.event(event);
    keep(f, before);
  }
  for (const type of Object.keys(require('../src/notices.cjs').TYPES)) {
    if (!noticeTypes[type]) throw new Error('No example notice of type ' + type);
    files['examples/notices/' + type + '.json'] = json(noticeTypes[type]);
  }
  return files;
}

if (require.main === module) {
  const files = build(), check = process.argv.includes('--check');
  for (const [file, content] of Object.entries(files)) {
    const target = path.join(root, file), bytes = Buffer.isBuffer(content) ? content : Buffer.from(content);
    if (check) {
      if (!fs.existsSync(target) || !fs.readFileSync(target).equals(bytes)) { console.error('Fixture drift: ' + file); process.exitCode = 1; }
    } else {
      fs.mkdirSync(path.dirname(target), {recursive: true});
      fs.writeFileSync(target, bytes);
    }
  }
  if (!process.exitCode) console.log(check ? 'Fixtures match the generator.' : 'Wrote ' + Object.keys(files).length + ' files.');
}
module.exports = {build, replay, bundle, documents, STAGES, ZONE, at, ACCOUNT, OWNER};

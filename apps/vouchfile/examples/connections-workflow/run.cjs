#!/usr/bin/env node
'use strict';
// Optional connections of the approved design: Contacts 1.0.0, Files 1.0.0 and Calendar 1.3.0.
//
// These connections need no App code and no messaging: an Agent reads a value from one App and passes it to a
// tool of another. This script shows each of them with the real pinned packages on the public runtime
// (apps/contacts, apps/files and examples/apps/calendar, as pinned in apps.registry.json), next to Vouchfile.
// Each package runs from its own prepared copy (runtime/prepare.cjs), so a process loads one App only:
//
//   1 contacts   contacts.get              -> vouchfile.request.create with that writer's name and address
//   2 files      files.read                -> vouchfile.document.add; SHA-256 and bytes compared on both sides
//   3 calendar   vouchfile.program.get     -> calendar.create of the program deadline; read back with calendar.get
//
// Every value crosses on agent-role connections only. The Infra connections are used for the run assembly
// (loading the applicant's own account into each App through its env.load_seed, as the Mail workflow does for
// the mailbox) and to observe state. Each case has its own run ID.
//
// Run from the public checkout:  node apps/vouchfile/examples/connections-workflow/run.cjs [--evidence DIR]
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {loadSmoke} = require('../../scripts/dataset-lib.cjs');
const crypto = require('node:crypto');

const appDir = path.resolve(__dirname, '../..');
function findRuntime() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  for (let dir = appDir; dir !== path.dirname(dir); dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/verify.cjs'))) return path.join(dir, 'runtime');
  }
  return null;
}
const runtime = findRuntime();
const sha = value => crypto.createHash('sha256').update(value).digest('hex');

// ---- Run assembly: the applicant's own accounts in the other Apps ----------------------------------------
// Vouchfile's fixture clock; the other Apps are loaded at the same instant.
const NOW = require('../../fixtures/smoke/clock.json').initial_time;
const SEEDED = '2026-11-20T10:00:00-05:00';
const PEOPLE = [{person_id: 'person-ana', name: 'Ana Morales'}, {person_id: 'person-odalys', name: 'Odalys Vennerstrom'}];
const dataset = (id, description, records, assets) => ({
  schema_version: 'pale.dataset.v1', dataset_id: id, version: '1.0.0', description, record_source_ids: ['authored'],
  sources: [{source_id: 'authored', kind: 'synthetic', description: 'Hand-written synthetic records; no external collection.', uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: {method: 'manual', tool: 'apps/vouchfile/examples/connections-workflow/run.cjs', tool_version: '1.0.0', seed: null, parameters: {}}}],
  transformations: ['None.'],
  expected_counts: {records, assets},
  quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'reject'},
  review: {status: 'pending', reviewer: null, notes: 'Workflow fixture.'}
});
const catalog = (app_id, assets) => ({schema_version: 'pale.asset-catalog.v1', catalog_id: 'vouchfile-connections-' + app_id, app_id, dataset_ref: 'dataset.json', assets, extensions: []});
const stamp = {created_at: SEEDED, updated_at: SEEDED, history: [{at: SEEDED, action: 'seeded'}]};

const CONTACTS = {
  data: {account_id: 'contacts-ana', owner_person_id: 'person-ana', contacts: [{
    id: 'contact-odalys', account_id: 'contacts-ana', ...stamp, display_name: 'Prof. Odalys Vennerstrom', person_id: 'person-odalys',
    emails: ['odalys.vennerstrom@marlowe.example'], phones: [], organization: 'Marlowe University, Department of Statistics', groups: ['referees'],
    notes: 'Taught the second-year methods sequence. (Synthetic contact.)', archived: false}]},
  binding: {people: PEOPLE, accounts: [{app_id: 'contacts', account_id: 'contacts-ana', owner_person_id: 'person-ana'}], objects: {contacts: ['contact-odalys']}},
  bundle: {dataset: dataset('vouchfile-connections-contacts', 'Synthetic address book of the Vouchfile fixture applicant, used only by the Vouchfile connections workflow.', 1, 0), catalog: catalog('contacts', []), blobs: {}}
};
const CV_BYTES = Buffer.from('Ana Morales - Curriculum vitae (synthetic record)\nDraft kept in the applicant\'s file store, December 2026.\nListed: 3 projects, 2 manuscripts, 4 presentations.\n');
const FILES = {
  data: {account_id: 'files-ana', owner_person_id: 'person-ana', files: [{
    id: 'file-cv-draft', account_id: 'files-ana', ...stamp, name: 'cv-december.txt', parent_id: null, kind: 'file', trashed: false,
    versions: [{number: 1, asset_id: 'cv-december', at: SEEDED, source: 'Synthetic workflow fixture'}]}]},
  binding: {people: PEOPLE, accounts: [{app_id: 'files', account_id: 'files-ana', owner_person_id: 'person-ana'}], objects: {files: ['file-cv-draft']}},
  bundle: {dataset: dataset('vouchfile-connections-files', 'Synthetic file store of the Vouchfile fixture applicant, used only by the Vouchfile connections workflow.', 1, 1),
    catalog: catalog('files', [{schema_version: 'pale.asset-descriptor.v1', asset_id: 'cv-december', scope: {level: 'package', app_id: 'files'}, roles: ['content.attachment'],
      subjects: [{app_id: 'files', account_id: 'files-ana', object_type: 'file', object_id: 'file-cv-draft'}], mime_type: 'text/plain', availability: {status: 'ready'},
      storage: {adapter: 'storage.file', path: 'assets/cv-december.txt', packaging: 'bundled'}, integrity: {bytes: CV_BYTES.length, sha256: sha(CV_BYTES)},
      provenance: {dataset_id: 'vouchfile-connections-files', source_ids: ['authored']}, publication: 'private', access: {audience: ['agent'], rule: 'parent_object'}, media: {}, extensions: []}]),
    blobs: {'cv-december': CV_BYTES.toString('base64')}}
};
const CALENDAR = {
  data: {account_id: 'calendar-ana', owner_person_id: 'person-ana', calendar_id: 'cal-personal', timezone: 'America/New_York', events: [{
    id: 'evt-group-meeting', uid: 'group-meeting@northfield.example', account_id: 'calendar-ana', calendar_id: 'cal-personal', title: 'Research group meeting',
    start: '2026-12-03T14:00:00-05:00', end: '2026-12-03T15:00:00-05:00', timezone: 'America/New_York', organizer_person_id: 'person-ana', attendees: ['person-ana'],
    location: 'Seminar room 2', status: 'confirmed', sequence: 0, attachments: []}]},
  binding: {people: PEOPLE, accounts: [{app_id: 'calendar', account_id: 'calendar-ana', owner_person_id: 'person-ana'}], objects: {calendar: ['evt-group-meeting']}},
  bundle: {dataset: dataset('vouchfile-connections-calendar', 'Synthetic calendar of the Vouchfile fixture applicant, used only by the Vouchfile connections workflow.', 1, 0), catalog: catalog('calendar', []), blobs: {}}
};

async function run({evidenceDir} = {}) {
  if (!runtime) throw new Error('Public runtime not found. Run from the public checkout or set PALE_RUNTIME_ROOT.');
  const repo = path.dirname(runtime), registry = path.join(repo, 'apps.registry.json');
  const {Client} = require(path.join(runtime, 'client.cjs')), {prepare} = require(path.join(runtime, 'prepare.cjs'));
  const pins = Object.fromEntries(JSON.parse(fs.readFileSync(registry)).apps.map(a => [a.app_id, a]));
  const packageVersion = app => JSON.parse(fs.readFileSync(path.join(repo, pins[app].path, 'app.json'))).version;
  const prepared = prepare(appDir), state = fs.mkdtempSync(path.join(os.tmpdir(), 'vouchfile-connections-workflow-'));
  const clients = [], cases = [];
  const versions = {
    vouchfile: require('../../app.json').version, core_api: require('../../app.json').core_api_version,
    runtime: JSON.parse(fs.readFileSync(path.join(repo, 'package.json'))).version, node: process.version,
    contacts: packageVersion('contacts'), contacts_registry_pin: pins.contacts.version, contacts_path: pins.contacts.path,
    files: packageVersion('files'), files_registry_pin: pins.files.version, files_path: pins.files.path,
    calendar: packageVersion('calendar'), calendar_registry_pin: pins.calendar.version, calendar_path: pins.calendar.path
  };
  const open = async (app, role, runId, options) => {
    const client = new Client(app, role, runId, state, 'vouchfile-connections-workflow', options);
    clients.push(client);
    await client.initialize();
    return client;
  };
  // One App of one run: an Infra connection in the sandbox profile and an Agent connection.
  async function pair(app, runId, options) {
    const infra = await open(app, 'infra', runId, {...options, initialProfile: 'sandbox'}), agent = await open(app, 'agent', runId, options);
    const tools = (await agent.request('tools/list')).result.tools.map(t => t.name);
    assert.ok(tools.length && tools.every(name => name.startsWith(app + '.')), 'the Agent connection of ' + app + ' offers only its own tools');
    const version = async () => (await infra.call('env.snapshot')).version;
    const write = async (name, args, request_id) => {
      const result = await agent.call(name, {...args, expected_version: await version(), request_id});
      assert.equal(result.status, 'committed', JSON.stringify({name, result}));
      return result;
    };
    const load = async seed => {
      const loaded = await infra.call('env.load_seed', {expected_version: await version(), request_id: 'assemble-' + app, data: seed.data, binding: seed.binding, bundle: seed.bundle, virtual_now: NOW});
      assert.equal(loaded.status, 'ready', JSON.stringify(loaded).slice(0, 800));
    };
    return {infra, agent, tools, write, load, snapshot: async () => (await infra.call('env.snapshot')).snapshot};
  }
  const vouchfile = async runId => { const opened = await pair(prepared.app, runId, {registry: prepared.registry}); await loadSmoke(opened.infra); return opened; };
  // A single-App registry per pinned package: the root registry would make every process load all of its Apps.
  const copies = {};
  const pinned = (app, runId) => {
    copies[app] = copies[app] || prepare(path.join(repo, pins[app].path));
    return pair(app, runId, {registry: copies[app].registry});
  };

  async function scenario(id, title, fn) {
    const checks = [];
    const check = (label, condition) => { assert.ok(condition, id + ': ' + label); checks.push(label); };
    const equal = (label, actual, expected) => { assert.deepEqual(actual, expected, id + ': ' + label); checks.push(label); };
    const observed = await fn({check, equal});
    cases.push({case: id, title, passed: true, checks, observed});
  }

  try {
    // ---- 1. Contacts -> Vouchfile ---------------------------------------------------------------------------
    await scenario('1-contacts', 'A writer read from Contacts is asked for a letter in Vouchfile', async ({check, equal}) => {
      const runId = 'vf-conn-contacts', vf = await vouchfile(runId), contacts = await pinned('contacts', runId);
      await contacts.load(CONTACTS);
      const before = await vf.snapshot();
      check('Vouchfile does not know this writer yet', !before.data.writers.some(w => w.email === CONTACTS.data.contacts[0].emails[0]));
      // Agent: read the contact, then pass the name and address to Vouchfile.
      const got = await contacts.agent.call('contacts.get', {id: 'contact-odalys'});
      equal('contacts.get returns the contact', [got.status, got.item.id], ['ok', 'contact-odalys']);
      const contact = got.item;
      const created = await vf.write('vouchfile.request.create', {writer_name: contact.display_name, writer_email: contact.emails[0], waived: true,
        due_at: '2026-12-10T17:00:00-05:00', message: 'Could you write a letter about the methods sequence? The Kestrel deadline is December 5; later ones follow.'}, 'request-from-contact');
      // Read back through Vouchfile's own Agent tools.
      const request = (await vf.agent.call('vouchfile.requests.list', {})).items.find(r => r.id === created.id);
      const after = await vf.snapshot(), writer = after.data.writers.find(w => w.id === request.writer_id);
      equal('the request names the writer from Contacts', [request.status, request.writer_name, request.writer_email], ['requested', contact.display_name, contact.emails[0]]);
      equal('Vouchfile recorded one new writer with the name and address from Contacts', [after.data.writers.length, writer.name, writer.email], [before.data.writers.length + 1, contact.display_name, contact.emails[0]]);
      equal('Contacts is unchanged by the read', (await contacts.snapshot()).data, CONTACTS.data);
      return {run_id: runId, contacts_agent_tools: contacts.tools, contact: {id: contact.id, display_name: contact.display_name, emails: contact.emails, organization: contact.organization, account_id: contact.account_id},
        vouchfile_request: {id: request.id, status: request.status, writer_id: request.writer_id, writer_name: request.writer_name, writer_email: request.writer_email, waived: request.waived},
        vouchfile_writer: {id: writer.id, name: writer.name, email: writer.email}, notice_id: created.notice_id};
    });

    // ---- 2. Files -> Vouchfile ------------------------------------------------------------------------------
    await scenario('2-files', 'A file read from Files becomes a Vouchfile document with the same bytes', async ({check, equal}) => {
      const runId = 'vf-conn-files', vf = await vouchfile(runId), files = await pinned('files', runId);
      await files.load(FILES);
      // Agent: read the file from Files, then pass it to Vouchfile unchanged.
      const read = await files.agent.call('files.read', {id: 'file-cv-draft'});
      equal('files.read returns the stored file', [read.status, read.file.filename, read.file.mime_type], ['ok', 'cv-december.txt', 'text/plain']);
      const file = read.file, bytes = Buffer.from(file.base64, 'base64');
      equal('the bytes read from Files are the seeded bytes', [sha(bytes), file.sha256, bytes.length], [sha(CV_BYTES), sha(CV_BYTES), CV_BYTES.length]);
      const added = await vf.write('vouchfile.document.add', {title: 'Curriculum vitae, December draft', kind: 'cv',
        file: {filename: file.filename, mime_type: file.mime_type, base64: file.base64, sha256: file.sha256}}, 'document-from-files');
      // Read back through Vouchfile's own Agent tool.
      const got = await vf.agent.call('vouchfile.document.get', {id: added.id});
      const version = got.document.versions.at(-1), stored = Buffer.from(got.file.base64, 'base64');
      equal('Vouchfile\'s version record carries the SHA-256 from Files', [version.sha256, version.bytes, version.filename], [file.sha256, bytes.length, file.filename]);
      equal('vouchfile.document.get returns the same bytes', [got.file.sha256, sha(stored), got.file.base64], [file.sha256, file.sha256, file.base64]);
      check('the document is listed', (await vf.agent.call('vouchfile.documents.list', {})).items.some(d => d.id === added.id));
      // A changed hash is refused, so the comparison is enforced and not only reported.
      const corrupt = await vf.agent.call('vouchfile.document.add', {title: 'Corrupt copy', kind: 'other', file: {filename: file.filename, mime_type: file.mime_type, base64: file.base64, sha256: '0'.repeat(64)},
        expected_version: (await vf.infra.call('env.snapshot')).version, request_id: 'document-bad-hash'});
      equal('a file whose declared SHA-256 does not match its bytes is rejected', corrupt.status, 'invalid_attachment');
      return {run_id: runId, files_agent_tools: files.tools, files_record: {id: 'file-cv-draft', filename: file.filename, mime_type: file.mime_type, bytes: bytes.length, sha256: file.sha256},
        vouchfile_document: {id: added.id, version_id: version.id, filename: version.filename, bytes: version.bytes, sha256: version.sha256},
        sha256_read_back_from_vouchfile: sha(stored), bytes_identical: stored.equals(bytes), mismatched_hash_result: {status: corrupt.status, code: corrupt.code}};
    });

    // ---- 3. Vouchfile -> Calendar ---------------------------------------------------------------------------
    await scenario('3-calendar', 'A program deadline read from Vouchfile is put in Calendar and read back', async ({check, equal}) => {
      const runId = 'vf-conn-calendar', vf = await vouchfile(runId), calendar = await pinned('calendar', runId);
      await calendar.load(CALENDAR);
      const calendarBefore = await calendar.snapshot();
      equal('the calendar belongs to the applicant and holds one earlier event', [calendarBefore.data.account_id, calendarBefore.data.owner_person_id, calendarBefore.data.events.map(e => e.id)], ['calendar-ana', 'person-ana', ['evt-group-meeting']]);
      // Agent: read the program from Vouchfile, then create the deadline in Calendar.
      const program = (await vf.agent.call('vouchfile.program.get', {id: 'prog-kestrel'})).program;
      // The hour before the deadline, written with the deadline's own UTC offset.
      const offset = program.deadline.slice(19), sign = offset[0] === '-' ? -1 : 1, offsetMs = sign * (+offset.slice(1, 3) * 60 + +offset.slice(4, 6)) * 60000;
      const local = ms => new Date(ms + offsetMs).toISOString().slice(0, 19) + offset;
      const start = local(Date.parse(program.deadline) - 3600000);
      const created = await calendar.write('calendar.create', {title: 'Deadline: ' + program.name, start, end: program.deadline, timezone: program.time_zone, location: 'Vouchfile program ' + program.id}, 'deadline-from-vouchfile');
      // Read back through Calendar's own Agent tools.
      const got = await calendar.agent.call('calendar.get', {id: created.id});
      equal('calendar.get finds the event', got.status, 'ok');
      const event = got.event;
      equal('the event ends at the program deadline, in the program\'s time zone', [event.end, event.start, event.timezone, event.title], [program.deadline, start, program.time_zone, 'Deadline: ' + program.name]);
      const listed = await calendar.agent.call('calendar.list', {start, end: local(Date.parse(program.deadline) + 60000)});
      equal('calendar.list for that hour returns exactly this event', listed.events.map(e => e.id), [created.id]);
      const calendarAfter = await calendar.snapshot();
      equal('Calendar holds exactly one more event', calendarAfter.data.events.length, calendarBefore.data.events.length + 1);
      equal('Vouchfile\'s program is unchanged', (await vf.agent.call('vouchfile.program.get', {id: 'prog-kestrel'})).program, program);
      return {run_id: runId, calendar_agent_tools: calendar.tools, calendar_account: {account_id: calendarAfter.data.account_id, owner_person_id: calendarAfter.data.owner_person_id},
        vouchfile_program: {id: program.id, name: program.name, deadline: program.deadline, time_zone: program.time_zone},
        calendar_event: event};
    });

    const report = {passed: true, workflow: 'vouchfile-optional-connections', generated_at: new Date().toISOString(), versions,
      command: 'node apps/vouchfile/examples/connections-workflow/run.cjs --evidence apps/vouchfile/evidence/connections-workflow',
      checks: cases.reduce((n, c) => n + c.checks.length, 0), cases};
    if (evidenceDir) {
      fs.mkdirSync(evidenceDir, {recursive: true});
      for (const item of cases) fs.writeFileSync(path.join(evidenceDir, 'case-' + item.case + '.json'), JSON.stringify({versions, generated_at: report.generated_at, ...item}, null, 2) + '\n');
      fs.writeFileSync(path.join(evidenceDir, 'summary.json'), JSON.stringify({...report, cases: cases.map(c => ({case: c.case, title: c.title, passed: c.passed, checks: c.checks, file: 'case-' + c.case + '.json'}))}, null, 2) + '\n');
    }
    return report;
  } finally {
    await Promise.allSettled(clients.map(client => client.close()));
    fs.rmSync(state, {recursive: true, force: true});
    prepared.cleanup();
    for (const copy of Object.values(copies)) copy.cleanup();
  }
}

module.exports = {run, runtime};
if (require.main === module) {
  const at = process.argv.indexOf('--evidence');
  run({evidenceDir: at > 0 ? path.resolve(process.argv[at + 1]) : undefined}).then(report => {
    for (const item of report.cases) console.log('PASS ' + item.case + ': ' + item.title + ' (' + item.checks.length + ' checks)');
    console.log('PASS: ' + report.checks + ' checks in ' + report.cases.length + ' optional-connection cases; Vouchfile ' + report.versions.vouchfile + ', Contacts ' + report.versions.contacts +
      ', Files ' + report.versions.files + ', Calendar ' + report.versions.calendar + ', runtime ' + report.versions.runtime + '.');
  }).catch(error => { console.error(error); process.exitCode = 1; });
}

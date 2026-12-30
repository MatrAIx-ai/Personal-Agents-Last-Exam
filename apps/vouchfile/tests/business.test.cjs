'use strict';
// App-only business tests: one success and at least one failure per tool, the Section 2 invariants,
// every rejected event transition, and the outbound notices. Runs with just this package directory.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');
const {fixture, root} = require('./harness.cjs');
const {compile} = require('./schema-validator.cjs');
const plugin = require('../plugin.cjs');
const notices = require('../src/notices.cjs');
const tz = require('../src/timezone.cjs');
const tools = require('../tools.json');
const manifest = require('../app.json');

const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const blob = (text, filename = 'note.txt', mime_type = 'text/plain') => {
  const bytes = Buffer.isBuffer(text) ? text : Buffer.from(text);
  return {filename, mime_type, base64: bytes.toString('base64'), sha256: sha(bytes)};
};
const pdf = (label, filename = 'file.pdf') => blob(Buffer.from('%PDF-1.4\n% synthetic test file: ' + label + '\n%%EOF\n'), filename, 'application/pdf');
const seedCopy = () => structuredClone(require('../fixtures/smoke/seed.json'));
const exampleEvent = name => structuredClone(require('../examples/events/' + name + '.json'));
const EVENT_FILES = fs.readdirSync(path.join(root, 'examples/events')).sort().map(name => name.replace(/\.json$/, ''));
const READ_TOOLS = tools.filter(t => t.read_only).map(t => t.name);
const PACKET = {program_id: 'prog-kestrel', document_version_ids: ['doc-1.v2', 'doc-2.v1'], letter_ids: ['letter-1', 'letter-2']};
let eventCounter = 0;
const event = (at, operation, payload) => ({event_id: 'test-evt-' + (++eventCounter), at, operation: 'vouchfile.' + operation, payload});
const upload = (at, request, label, pages = 1, operation = 'writer.uploaded') =>
  event(at, operation, {letter_request_id: request, file: pdf(label, 'letter.pdf'), pages});

// The call must fail with exactly this code and leave data, stored bytes and the clock untouched.
function rejects(f, fn, code) {
  const before = JSON.stringify(f.data), assets = JSON.stringify(f.assets()), now = f.now;
  assert.throws(fn, error => { assert.equal(error.code, code, error.message); return true; });
  assert.equal(JSON.stringify(f.data), before, 'business data changed by a rejected ' + code);
  assert.equal(JSON.stringify(f.assets()), assets, 'stored bytes changed by a rejected ' + code);
  assert.equal(f.now, now, 'clock changed by a rejected ' + code);
}
// A read must succeed and change nothing.
function reads(f, name, args = {}) {
  const before = JSON.stringify(f.data);
  const result = f.call(name, args);
  assert.equal(JSON.stringify(f.data), before);
  return result;
}

// ---- Package and declarations ----------------------------------------------------------------------
test('package declares the 18 tools of the approved design, account.get and six events', () => {
  assert.deepEqual(tools.map(t => t.name.replace('vouchfile.', '')).sort(), ['account.get', 'deliveries.list', 'delivery.get', 'delivery.preview', 'delivery.send',
    'document.add', 'document.archive', 'document.get', 'documents.list', 'help.get', 'letters.list', 'outbound', 'program.get', 'programs.list',
    'request.cancel', 'request.create', 'request.remind', 'request.update', 'requests.list'].sort());
  assert.deepEqual(tools.filter(t => !t.read_only).map(t => t.name.replace('vouchfile.', '')).sort(),
    ['delivery.send', 'document.add', 'document.archive', 'request.cancel', 'request.create', 'request.remind', 'request.update']);
  assert.deepEqual([...manifest.event_types].sort(), ['vouchfile.program.status', 'vouchfile.program.updated', 'vouchfile.writer.declined',
    'vouchfile.writer.replaced', 'vouchfile.writer.uploaded', 'vouchfile.writer.viewed']);
  const policies = require('../fixtures/policies.json');
  assert.deepEqual(policies.scenario.allow, READ_TOOLS);
  assert.deepEqual(policies.sandbox.allow, tools.map(t => t.name));
  const contribution = require('../contribution/contribution.json');
  assert.equal(contribution.gui_ref, 'gui.json');
  assert.deepEqual(contribution.messaging.receives, []);
  assert.deepEqual(contribution.messaging.publishes, [{channel: 'channel.email', schema_id: 'urn:pale:email-message:2', schema_ref: 'schemas/router-message.schema.json',
    status: 'implemented', event_type: 'org.pale.mail.notification.v1', payload_schema_id: 'urn:pale:email-payload:1'}]);
});
test('account.get names the applicant, the zone of the account and the current time', () => {
  const f = fixture(), r = reads(f, 'vouchfile.account.get');
  assert.deepEqual(r.account, {id: f.data.account_id, ...f.data.applicant});
  assert.equal(r.now, f.now); assert.equal(r.today, '2026-12-02');
});
test('generated tools and schemas match their generator', () => {
  execFileSync(process.execPath, [path.join(root, 'scripts/generate-contracts.cjs'), '--check'], {encoding: 'utf8'});
});
test('the pinned copy of Mail 1.3.0 wire schema is the reviewed one', () => {
  // SHA-256 of examples/apps/mail/schemas/router-message.schema.json at Mail 1.3.0; the copy must stay byte-identical.
  assert.equal(sha(fs.readFileSync(path.join(root, 'schemas/router-message.schema.json'))), '74d5a4b4406b7ac1870dbecc114cae3f8978846a6e9999b46d33b7470598b4f0');
});
test('the fixture loads and unbound, duplicate or inconsistent history is rejected', () => {
  const f = fixture();
  const invalid = change => { const seed = seedCopy(); change(seed); assert.throws(() => plugin.validateSeed(f.ctx, seed), {code: 'invalid_seed'}); };
  invalid(s => { s.account_id = 'unbound-account'; });
  invalid(s => { s.requests[1].id = 'req-1'; });
  invalid(s => { s.letters[0].id = 'doc-1'; });
  invalid(s => { s.requests[2].letter_id = 'letter-1'; });
  invalid(s => { s.requests[0].letter_id = null; });
  invalid(s => { s.requests[0].writer_id = 'writer-99'; });
  invalid(s => { s.writers[3].person_id = 'person-unknown'; });
  invalid(s => { s.documents[0].versions[1].number = 3; });
  invalid(s => { s.deliveries[0].letters[0].version = 9; });
  invalid(s => { s.deliveries[0].documents[0].version_id = 'doc-9.v1'; });
  invalid(s => { s.deliveries[0].program_id = 'prog-none'; });
  invalid(s => { s.notices[0].object_id = 'req-99'; });
  invalid(s => { s.notices[3].sequence = 5; });
  invalid(s => { s.requests[0].history[0].at = '2099-01-01T00:00:00Z'; });
});

// ---- Documents -------------------------------------------------------------------------------------
test('documents.list returns metadata without bytes and hides archived documents by default', () => {
  const f = fixture();
  const items = reads(f, 'vouchfile.documents.list').items;
  assert.deepEqual(items.map(d => d.id), ['doc-1', 'doc-2']);
  assert.equal(items[0].versions.length, 2);
  assert.ok(!JSON.stringify(items).includes('base64'));
  f.call('vouchfile.document.archive', {id: 'doc-2'});
  assert.deepEqual(reads(f, 'vouchfile.documents.list').items.map(d => d.id), ['doc-1']);
  assert.deepEqual(reads(f, 'vouchfile.documents.list', {include_archived: true}).items.map(d => d.id), ['doc-1', 'doc-2']);
  rejects(f, () => f.call('vouchfile.documents.list', {role: 'infra'}), 'invalid_arguments');
});
test('document.get returns the bytes of the selected version; unknown IDs and versions are not_found', () => {
  const f = fixture();
  const latest = reads(f, 'vouchfile.document.get', {id: 'doc-1'});
  assert.equal(latest.version_number, 2);
  assert.deepEqual(Buffer.from(latest.file.base64, 'base64'), fs.readFileSync(path.join(root, 'fixtures/smoke/assets/cv-v2.pdf')));
  assert.equal(latest.file.sha256, latest.document.versions[1].sha256);
  const first = reads(f, 'vouchfile.document.get', {id: 'doc-1', version: 1});
  assert.deepEqual(Buffer.from(first.file.base64, 'base64'), fs.readFileSync(path.join(root, 'fixtures/smoke/assets/cv-v1.pdf')));
  rejects(f, () => f.call('vouchfile.document.get', {id: 'doc-404'}), 'not_found');
  rejects(f, () => f.call('vouchfile.document.get', {id: 'doc-1', version: 9}), 'not_found');
  rejects(f, () => f.call('vouchfile.document.get', {id: 'letter-1'}), 'not_found');
});
test('document.get returns metadata only when the bytes are missing', () => {
  const seed = seedCopy();
  seed.documents[0].versions[1].available = false;
  const f = fixture({seed, missing: ['cv-v2']});
  const result = reads(f, 'vouchfile.document.get', {id: 'doc-1'});
  assert.equal(result.file, null);
  assert.equal(result.document.versions[1].available, false);
});
test('document.add creates a document or a new version; old versions stay readable', () => {
  const f = fixture();
  const created = f.call('vouchfile.document.add', {title: 'Teaching statement', kind: 'teaching_statement', file: blob('I teach field methods.\n', 'teaching.txt')});
  assert.deepEqual(created, {id: 'doc-3', version_id: 'doc-3.v1', number: 1});
  const original = f.call('vouchfile.document.get', {id: 'doc-1'}).file;
  const added = f.call('vouchfile.document.add', {id: 'doc-1', file: pdf('cv third version', 'cv-v3.pdf')});
  assert.deepEqual(added, {id: 'doc-1', version_id: 'doc-1.v3', number: 3});
  assert.equal(f.call('vouchfile.document.get', {id: 'doc-1'}).file.sha256, pdf('cv third version').sha256);
  assert.deepEqual(f.call('vouchfile.document.get', {id: 'doc-1', version: 2}).file, original);
  assert.equal(f.data.documents[0].history.at(-1).action, 'version_added');
});
test('document.add rejects bad hashes, large files, wrong formats and incomplete input with nothing changed', () => {
  const f = fixture();
  // invalid_attachment is Core's code; the harness stand-in reproduces its outcome for hash and format errors.
  rejects(f, () => f.call('vouchfile.document.add', {title: 'X', kind: 'other', file: {...blob('abc\n'), sha256: '0'.repeat(64)}}), 'invalid_attachment');
  rejects(f, () => f.call('vouchfile.document.add', {title: 'X', kind: 'other', file: blob('not a pdf\n', 'x.pdf', 'application/pdf')}), 'invalid_attachment');
  rejects(f, () => f.call('vouchfile.document.add', {title: 'X', kind: 'other', file: blob('a'.repeat(16385))}), 'file_too_large');
  rejects(f, () => f.call('vouchfile.document.add', {id: 'doc-1', file: blob('a'.repeat(20000))}), 'file_too_large');
  assert.equal(f.call('vouchfile.document.add', {title: 'Exactly at the limit', kind: 'other', file: blob('a'.repeat(16384))}).number, 1);
  rejects(f, () => f.call('vouchfile.document.add', {title: 'X', kind: 'other', file: blob('{}', 'x.json', 'application/json')}), 'invalid_arguments');
  rejects(f, () => f.call('vouchfile.document.add', {file: blob('abc\n')}), 'invalid_arguments');
  rejects(f, () => f.call('vouchfile.document.add', {id: 'doc-1', title: 'Renamed', file: blob('abc\n')}), 'invalid_arguments');
  rejects(f, () => f.call('vouchfile.document.add', {id: 'doc-404', file: blob('abc\n')}), 'not_found');
  f.call('vouchfile.document.archive', {id: 'doc-2'});
  rejects(f, () => f.call('vouchfile.document.add', {id: 'doc-2', file: blob('abc\n')}), 'conflict');
});
test('document.add beyond the instance asset budget fails as invalid_bundle with nothing changed', () => {
  // The budget is Core's (64 assets / 1 MiB); the harness stand-in reproduces the outcome. The fixture holds 5 assets.
  const f = fixture();
  for (let i = 0; i < 59; i++) f.call('vouchfile.document.add', {title: 'Filler ' + i, kind: 'other', file: blob('filler ' + i + '\n', 'filler-' + i + '.txt')});
  assert.equal(f.assets().length, 64);
  rejects(f, () => f.call('vouchfile.document.add', {title: 'One too many', kind: 'other', file: blob('one too many\n')}), 'invalid_bundle');
});
test('document.archive hides a document from new deliveries and keeps it in old ones', () => {
  const f = fixture(), before = f.call('vouchfile.delivery.get', {id: 'd-1'}).delivery;
  assert.deepEqual(f.call('vouchfile.document.archive', {id: 'doc-1'}), {id: 'doc-1'});
  assert.equal(f.data.documents[0].archived, true);
  assert.deepEqual(f.call('vouchfile.delivery.get', {id: 'd-1'}).delivery, before);
  assert.ok(f.call('vouchfile.document.get', {id: 'doc-1'}).file, 'an archived document stays readable');
  rejects(f, () => f.call('vouchfile.delivery.preview', PACKET), 'invalid_selection');
  rejects(f, () => f.call('vouchfile.document.archive', {id: 'doc-1'}), 'conflict');
  rejects(f, () => f.call('vouchfile.document.archive', {id: 'doc-404'}), 'not_found');
});

// ---- Requests and letters --------------------------------------------------------------------------
test('requests.list shows status, waiver, reminders and history; a bad filter is rejected', () => {
  const f = fixture();
  const items = reads(f, 'vouchfile.requests.list').items;
  assert.deepEqual(items.map(r => [r.id, r.status, r.waived]), [['req-1', 'uploaded', true], ['req-2', 'uploaded', true], ['req-3', 'requested', true], ['req-4', 'requested', false]]);
  assert.equal(items[0].writer_name, 'Dr. Ilse Brandt');
  assert.deepEqual(items[0].history.map(h => h.action), ['requested', 'viewed', 'uploaded']);
  assert.equal(items[0].next_reminder_at, null);
  assert.equal(items[2].next_reminder_at, '2026-11-27T10:00:00-05:00');
  assert.deepEqual(items.map(r => r.sequence), [1, 1, 1, 1]);
  assert.deepEqual(reads(f, 'vouchfile.requests.list', {status: 'requested'}).items.map(r => r.id), ['req-3', 'req-4']);
  rejects(f, () => f.call('vouchfile.requests.list', {status: 'lost'}), 'invalid_arguments');
});
test('letters.list shows metadata only; unknown arguments are rejected', () => {
  const f = fixture();
  const items = reads(f, 'vouchfile.letters.list').items;
  assert.deepEqual(items, [
    {id: 'letter-1', request_id: 'req-1', request_status: 'uploaded', writer_id: 'writer-1', writer_name: 'Dr. Ilse Brandt', waived: true, latest_version: 1,
      versions: [{number: 1, uploaded_at: '2026-11-25T16:20:00-05:00', pages: 2, available: true}], eligible_for_delivery: true},
    {id: 'letter-2', request_id: 'req-2', request_status: 'uploaded', writer_id: 'writer-2', writer_name: 'Prof. Tomas Okafor', waived: true, latest_version: 1,
      versions: [{number: 1, uploaded_at: '2026-11-28T12:05:00-05:00', pages: 1, available: true}], eligible_for_delivery: true}]);
  assert.deepEqual(reads(f, 'vouchfile.letters.list', {request_id: 'req-2'}).items.map(l => l.id), ['letter-2']);
  rejects(f, () => f.call('vouchfile.letters.list', {include_bytes: true}), 'invalid_arguments');
});
test('request.create records a request and a notice; waiver, address and due date are required and valid', () => {
  const f = fixture();
  const args = {writer_name: 'Dr. Petra Lindqvist', writer_email: 'petra.lindqvist@fjordlab.example', waived: false, due_at: '2026-12-20T17:00:00-05:00', message: 'A short letter, please.'};
  const result = f.call('vouchfile.request.create', args);
  assert.equal(result.id, 'req-5');
  assert.equal(result.writer_id, 'writer-5');
  const request = f.data.requests.at(-1), notice = f.data.notices.at(-1);
  assert.deepEqual([request.status, request.waived, request.letter_id, request.created_at], ['requested', false, null, f.now]);
  assert.deepEqual([notice.id, notice.type, notice.object_id, notice.sequence], [result.notice_id, 'request_created', 'req-5', 1]);
  const {waived, ...noWaiver} = args;
  rejects(f, () => f.call('vouchfile.request.create', {...noWaiver, writer_email: 'other@fjordlab.example'}), 'invalid_arguments');
  rejects(f, () => f.call('vouchfile.request.create', {...args, writer_email: 'not-an-address'}), 'invalid_arguments');
  rejects(f, () => f.call('vouchfile.request.create', {...args, writer_email: 'new@fjordlab.example', due_at: '2026-12-01T17:00:00-05:00'}), 'invalid_due_date');
  // An existing writer is matched by address, whatever the letter case, and keeps the recorded name.
  const second = f.call('vouchfile.request.create', {...args, writer_name: 'Somebody Else', writer_email: 'Petra.Lindqvist@FjordLab.example'});
  assert.equal(second.writer_id, 'writer-5');
  assert.deepEqual(f.call('vouchfile.requests.list').items.slice(-2).map(r => [r.writer_name, r.sequence, r.status]), [['Dr. Petra Lindqvist', 1, 'requested'], ['Dr. Petra Lindqvist', 2, 'requested']]);
});
test('requests to one writer are numbered, so equal requests at one clock value stay distinct records', () => {
  const f = fixture();
  const args = {writer_name: 'Dr. Edge', writer_email: 'edge@writers.example', waived: true, due_at: '2026-12-20T17:00:00-05:00', message: 'please'};
  const a = f.call('vouchfile.request.create', args);
  f.call('vouchfile.request.cancel', {id: a.id});
  const b = f.call('vouchfile.request.create', args);
  f.call('vouchfile.request.cancel', {id: b.id});
  const [first, second] = f.data.requests.slice(-2);
  assert.deepEqual([first.sequence, second.sequence, first.status, second.status], [1, 2, 'cancelled', 'cancelled']);
  // Core rejects two records that are equal apart from their ID; the sequence number is what tells these apart.
  const body = ({id, ...rest}) => JSON.stringify(rest);
  assert.notEqual(body(first), body(second));
  assert.equal(body({...first, sequence: 2}), body(second));
  const records = plugin.records(f.data).map(body);
  assert.equal(new Set(records).size, records.length);
  const seed = seedCopy();
  seed.requests[0].sequence = 2;
  assert.throws(() => fixture({seed}), {code: 'invalid_seed'});
});
test('request.update changes message or due date of an open request only', () => {
  const f = fixture();
  assert.deepEqual(f.call('vouchfile.request.update', {id: 'req-3', patch: {message: 'Updated note.', due_at: '2026-12-10T17:00:00-05:00'}}), {id: 'req-3'});
  const request = f.data.requests[2];
  assert.deepEqual([request.message, request.due_at, request.waived, request.status], ['Updated note.', '2026-12-10T17:00:00-05:00', true, 'requested']);
  assert.equal(request.history.at(-1).action, 'updated');
  rejects(f, () => f.call('vouchfile.request.update', {id: 'req-1', patch: {message: 'Too late.'}}), 'request_closed');
  rejects(f, () => f.call('vouchfile.request.update', {id: 'req-3', patch: {}}), 'invalid_arguments');
  rejects(f, () => f.call('vouchfile.request.update', {id: 'req-3', patch: {due_at: '2026-12-01T00:00:00-05:00'}}), 'invalid_due_date');
  rejects(f, () => f.call('vouchfile.request.update', {id: 'req-3', patch: {status: 'uploaded'}}), 'invalid_arguments');
  rejects(f, () => f.call('vouchfile.request.update', {id: 'req-404', patch: {message: 'x'}}), 'not_found');
});
test('request.cancel closes an open request; uploaded, declined and cancelled requests cannot be cancelled', () => {
  const f = fixture();
  assert.deepEqual(f.call('vouchfile.request.cancel', {id: 'req-3'}), {id: 'req-3'});
  assert.equal(f.data.requests[2].status, 'cancelled');
  rejects(f, () => f.call('vouchfile.request.cancel', {id: 'req-1'}), 'letter_already_uploaded');
  rejects(f, () => f.call('vouchfile.request.cancel', {id: 'req-3'}), 'request_closed');
  f.event(exampleEvent('3-writer-declined'));
  rejects(f, () => f.call('vouchfile.request.cancel', {id: 'req-4'}), 'request_closed');
  rejects(f, () => f.call('vouchfile.request.cancel', {id: 'req-404'}), 'not_found');
});
test('request.remind records a reminder time and nothing else', () => {
  const f = fixture(), noticesBefore = f.data.notices.length;
  const result = f.call('vouchfile.request.remind', {id: 'req-3'});
  assert.deepEqual(result, {id: 'req-3', reminded_at: '2026-12-02T09:00:00-05:00', next_reminder_at: '2026-12-09T09:00:00-05:00'});
  assert.deepEqual(f.data.requests[2].reminders, ['2026-12-02T09:00:00-05:00']);
  assert.equal(f.data.requests[2].history.at(-1).action, 'reminded');
  assert.equal(f.data.notices.length, noticesBefore, 'a reminder sends and records no notice');
  rejects(f, () => f.call('vouchfile.request.remind', {id: 'req-1'}), 'request_closed');
  rejects(f, () => f.call('vouchfile.request.remind', {id: 'req-404'}), 'not_found');
});

// ---- Programs --------------------------------------------------------------------------------------
test('programs.list and program.get show requirements, deadline, time zone and update policy', () => {
  const f = fixture();
  const items = reads(f, 'vouchfile.programs.list').items;
  assert.deepEqual(items.map(p => [p.id, p.time_zone, p.deadline, p.deadline_local, p.accepts_updates, p.deadline_passed, p.deliveries_sent]), [
    ['prog-kestrel', 'America/New_York', '2026-12-05T17:00:00-05:00', '2026-12-05 17:00', true, false, 1],
    ['prog-aster', 'Asia/Tokyo', '2026-12-03T17:00:00+09:00', '2026-12-03 17:00', false, false, 0]]);
  const program = reads(f, 'vouchfile.program.get', {id: 'prog-kestrel'}).program;
  assert.deepEqual(program.requirements, {letters_required: 3, waiver_required: true, documents: ['cv', 'research_statement']});
  rejects(f, () => f.call('vouchfile.program.get', {id: 'prog-404'}), 'not_found');
  rejects(f, () => f.call('vouchfile.programs.list', {id: 'prog-kestrel'}), 'invalid_arguments');
});

// ---- Deliveries ------------------------------------------------------------------------------------
test('delivery.preview resolves the packet and lists requirement gaps without changing anything', () => {
  const f = fixture();
  const preview = reads(f, 'vouchfile.delivery.preview', PACKET);
  assert.deepEqual(preview.documents.map(d => d.version_id), ['doc-1.v2', 'doc-2.v1']);
  assert.deepEqual(preview.letters.map(l => [l.letter_id, l.version, l.pages]), [['letter-1', 1, 2], ['letter-2', 1, 1]]);
  assert.deepEqual(preview.gaps, [{code: 'letters_missing', message: '2 of 3 required letters selected.'}]);
  assert.deepEqual([preview.complete, preview.prior_deliveries, preview.blocked_by], [false, 1, 'requirements_not_met']);
  const bare = reads(f, 'vouchfile.delivery.preview', {program_id: 'prog-kestrel', document_version_ids: [], letter_ids: []});
  assert.deepEqual(bare.gaps.map(g => [g.code, g.kind]), [['letters_missing', undefined], ['document_missing', 'cv'], ['document_missing', 'research_statement']]);
  const aster = reads(f, 'vouchfile.delivery.preview', {program_id: 'prog-aster', document_version_ids: ['doc-1.v1'], letter_ids: ['letter-1', 'letter-2']});
  assert.deepEqual([aster.complete, aster.blocked_by, aster.prior_deliveries], [true, null, 0]);
});
test('delivery.preview flags a letter that is not waived when the program requires waived letters', () => {
  const f = fixture();
  f.event(upload('2026-12-02T10:00:00-05:00', 'req-4', 'unwaived letter'));
  const preview = f.call('vouchfile.delivery.preview', {...PACKET, letter_ids: ['letter-1', 'letter-2', 'letter-3']});
  assert.deepEqual(preview.gaps, [{code: 'waiver_required', message: 'The program requires waived letters; letter letter-3 is not waived.', letter_id: 'letter-3'}]);
  assert.equal(f.call('vouchfile.delivery.preview', {program_id: 'prog-aster', document_version_ids: ['doc-1.v2'], letter_ids: ['letter-1', 'letter-3']}).complete, true);
});
test('delivery.preview shows a letter uploaded later as eligible and a replaced letter in its latest version', () => {
  const f = fixture(), withThird = {...PACKET, letter_ids: ['letter-1', 'letter-2', 'letter-3']};
  // Before the upload the third letter does not exist.
  rejects(f, () => f.call('vouchfile.delivery.preview', withThird), 'not_found');
  f.event(exampleEvent('2-writer-uploaded'));
  const uploaded = reads(f, 'vouchfile.delivery.preview', withThird);
  assert.deepEqual(uploaded.letters.map(l => [l.letter_id, l.version]), [['letter-1', 1], ['letter-2', 1], ['letter-3', 1]]);
  assert.equal(f.call('vouchfile.letters.list').items.find(l => l.id === 'letter-3').eligible_for_delivery, true);
  f.event(exampleEvent('4-writer-replaced'));
  const replaced = reads(f, 'vouchfile.delivery.preview', withThird);
  assert.deepEqual(replaced.letters.map(l => [l.letter_id, l.version]), [['letter-1', 2], ['letter-2', 1], ['letter-3', 1]]);
  assert.equal(f.call('vouchfile.letters.list').items.find(l => l.id === 'letter-1').eligible_for_delivery, true);
});

test('delivery.preview rejects archived documents, letters of closed requests, missing files and unknown IDs', () => {
  const f = fixture();
  rejects(f, () => f.call('vouchfile.delivery.preview', {...PACKET, program_id: 'prog-404'}), 'not_found');
  rejects(f, () => f.call('vouchfile.delivery.preview', {...PACKET, document_version_ids: ['doc-1.v9']}), 'not_found');
  rejects(f, () => f.call('vouchfile.delivery.preview', {...PACKET, letter_ids: ['letter-404']}), 'not_found');
  rejects(f, () => f.call('vouchfile.delivery.preview', {...PACKET, document_version_ids: ['doc-1.v1', 'doc-1.v2']}), 'invalid_selection');
  rejects(f, () => f.call('vouchfile.delivery.preview', {...PACKET, letter_ids: ['letter-1', 'letter-1']}), 'invalid_arguments');
  for (const status of ['declined', 'cancelled']) {
    const seed = seedCopy();
    seed.requests[1].status = status;
    const closed = fixture({seed});
    assert.equal(closed.call('vouchfile.letters.list').items[1].eligible_for_delivery, false);
    rejects(closed, () => closed.call('vouchfile.delivery.preview', PACKET), 'invalid_selection');
    rejects(closed, () => closed.call('vouchfile.delivery.send', {...PACKET, allow_incomplete: true}), 'invalid_selection');
  }
  const noLetter = seedCopy();
  noLetter.letters[0].versions[0].available = false;
  const a = fixture({seed: noLetter, missing: ['letter-brandt']});
  rejects(a, () => a.call('vouchfile.delivery.preview', PACKET), 'invalid_selection');
  rejects(a, () => a.call('vouchfile.delivery.send', {...PACKET, allow_incomplete: true}), 'invalid_selection');
  const noDocument = seedCopy();
  noDocument.documents[1].versions[0].available = false;
  const b = fixture({seed: noDocument, missing: ['research-statement']});
  rejects(b, () => b.call('vouchfile.delivery.preview', PACKET), 'invalid_selection');
});
test('a document file the bundle declares missing cannot be delivered even when the record says available', () => {
  // Seed and bundle disagree: the record keeps available: true, the platform reader reports the bytes missing.
  const f = fixture({missing: ['research-statement']});
  assert.equal(f.data.documents[1].versions[0].available, true);
  assert.equal(f.call('vouchfile.document.get', {id: 'doc-2'}).file, null);
  rejects(f, () => f.call('vouchfile.delivery.preview', PACKET), 'invalid_selection');
  rejects(f, () => f.call('vouchfile.delivery.send', {...PACKET, allow_incomplete: true}), 'invalid_selection');
  const others = {...PACKET, document_version_ids: ['doc-1.v2']};
  assert.deepEqual(f.call('vouchfile.delivery.preview', others).documents.map(d => d.version_id), ['doc-1.v2']);
  // Letters cannot be read by the App, so for letters the record's flag is all there is: this is the documented limit.
  const letters = fixture({missing: ['letter-okafor']});
  assert.equal(letters.call('vouchfile.delivery.preview', PACKET).letters.length, 2);
});
test('delivery.send stores an immutable snapshot and a notice', () => {
  const f = fixture();
  f.event(exampleEvent('2-writer-uploaded'));
  const packet = {...PACKET, letter_ids: ['letter-1', 'letter-2', 'letter-3']};
  const result = f.call('vouchfile.delivery.send', packet);
  assert.deepEqual([result.id, result.complete], ['d-2', true]);
  const delivery = f.call('vouchfile.delivery.get', {id: 'd-2'}).delivery;
  assert.deepEqual([delivery.status, delivery.sequence, delivery.sent_at, delivery.program_id], ['sent', 2, f.now, 'prog-kestrel']);
  assert.deepEqual(delivery.letters.map(l => l.letter_id), ['letter-1', 'letter-2', 'letter-3']);
  assert.deepEqual(delivery.gaps, []);
  const notice = f.data.notices.at(-1);
  assert.deepEqual([notice.id, notice.type, notice.object_id], [result.notice_id, 'delivery_sent', 'd-2']);
  assert.match(notice.text, /3 letters and 2 documents/);
});
test('delivery.send rejects gaps without allow_incomplete, a second delivery without updates, and unknown IDs', () => {
  const f = fixture();
  rejects(f, () => f.call('vouchfile.delivery.send', PACKET), 'requirements_not_met');
  rejects(f, () => f.call('vouchfile.delivery.send', {...PACKET, allow_incomplete: false}), 'requirements_not_met');
  rejects(f, () => f.call('vouchfile.delivery.send', {...PACKET, program_id: 'prog-404'}), 'not_found');
  const incomplete = f.call('vouchfile.delivery.send', {...PACKET, allow_incomplete: true});
  assert.equal(incomplete.complete, false);
  assert.equal(f.call('vouchfile.delivery.get', {id: incomplete.id}).delivery.gaps[0].code, 'letters_missing');
  const aster = {program_id: 'prog-aster', document_version_ids: ['doc-1.v2'], letter_ids: ['letter-1', 'letter-2']};
  assert.equal(f.call('vouchfile.delivery.send', aster).complete, true);
  assert.equal(f.call('vouchfile.delivery.preview', aster).blocked_by, 'updates_not_accepted');
  rejects(f, () => f.call('vouchfile.delivery.send', aster), 'updates_not_accepted');
  rejects(f, () => f.call('vouchfile.delivery.send', {...aster, allow_incomplete: true}), 'updates_not_accepted');
});
test('deliveries.list and delivery.get show the snapshot and the program status history', () => {
  const f = fixture();
  const items = reads(f, 'vouchfile.deliveries.list').items;
  assert.deepEqual(items.map(d => d.id), ['d-1']);
  assert.deepEqual(items[0].status_history, [{at: '2026-12-01T16:00:00-05:00', status: 'received'}]);
  assert.deepEqual(reads(f, 'vouchfile.deliveries.list', {program_id: 'prog-aster'}).items, []);
  const delivery = reads(f, 'vouchfile.delivery.get', {id: 'd-1'}).delivery;
  assert.deepEqual(delivery, items[0]);
  assert.deepEqual(delivery.documents.map(d => [d.document_id, d.number]), [['doc-1', 2], ['doc-2', 1]]);
  rejects(f, () => f.call('vouchfile.delivery.get', {id: 'd-404'}), 'not_found');
  rejects(f, () => f.call('vouchfile.deliveries.list', {status: 'sent'}), 'invalid_arguments');
});
test('help.get states every business rule', () => {
  const f = fixture();
  const page = reads(f, 'vouchfile.help.get');
  const text = page.sections.map(s => s.heading + ' ' + s.text).join(' ');
  for (const phrase of ['declined or cancelled', 'file is missing', 'snapshot', 'never shown', 'cannot be changed', 'at most one every 7 days', 'chosen per delivery', 'own time zone', 'accepts updates', 'allow_incomplete', '16384 bytes'])
    assert.ok(text.includes(phrase), 'rules page mentions: ' + phrase);
  assert.deepEqual(page.limits, {max_file_bytes: 16384, reminder_interval_days: 7, document_mime_types: ['application/pdf', 'text/plain'], letter_mime_types: ['application/pdf']});
  rejects(f, () => f.call('vouchfile.help.get', {topic: 'letters'}), 'invalid_arguments');
});

// ---- Section 2 invariants --------------------------------------------------------------------------
test('invariant: a delivery is a snapshot', () => {
  const f = fixture(), before = f.call('vouchfile.delivery.get', {id: 'd-1'}).delivery;
  const same = () => assert.deepEqual({...f.call('vouchfile.delivery.get', {id: 'd-1'}).delivery, status_history: before.status_history}, before);
  f.event(exampleEvent('2-writer-uploaded'));          // a third letter arrives after the delivery
  same();
  assert.deepEqual(f.call('vouchfile.delivery.get', {id: 'd-1'}).delivery.letters.map(l => l.letter_id), ['letter-1', 'letter-2']);
  f.event(exampleEvent('4-writer-replaced'));          // letter-1 gets a second version
  same();
  assert.equal(f.call('vouchfile.delivery.get', {id: 'd-1'}).delivery.letters[0].version, 1);
  f.call('vouchfile.document.add', {id: 'doc-1', file: pdf('cv after delivery', 'cv-v3.pdf')});
  f.call('vouchfile.document.archive', {id: 'doc-2'});
  f.event(exampleEvent('6-program-updated'));          // the program changes its deadline
  same();
  assert.equal(f.call('vouchfile.delivery.get', {id: 'd-1'}).delivery.deadline, '2026-12-05T17:00:00-05:00');
  // A new delivery, allowed because the program accepts updates, takes the latest letter version.
  const sent = f.call('vouchfile.delivery.send', {program_id: 'prog-kestrel', document_version_ids: ['doc-1.v3'], letter_ids: ['letter-1', 'letter-2', 'letter-3'], allow_incomplete: true});
  const second = f.call('vouchfile.delivery.get', {id: sent.id}).delivery;
  assert.deepEqual(second.letters.map(l => [l.letter_id, l.version]), [['letter-1', 2], ['letter-2', 1], ['letter-3', 1]]);
  assert.equal(second.deadline, '2026-12-08T17:00:00-05:00');
  same();
  // A later replacement does not reach the second delivery either.
  f.event(event('2026-12-05T09:00:00-05:00', 'writer.replaced', {letter_request_id: 'req-3', file: pdf('third letter revised', 'letter.pdf'), pages: 4}));
  assert.deepEqual(f.call('vouchfile.delivery.get', {id: sent.id}).delivery, second);
});
test('invariant: no read tool returns letter bytes', () => {
  const f = fixture();
  for (const name of EVENT_FILES) f.event(exampleEvent(name));
  f.call('vouchfile.delivery.send', {...PACKET, letter_ids: ['letter-1', 'letter-2', 'letter-3']});
  const letters = f.assets('letter');
  assert.equal(letters.length, 4, 'two seeded letters, one uploaded, one replacement');
  const outputs = [];
  const run = (name, args) => { try { outputs.push(JSON.stringify(reads(f, name, args))); } catch (error) { assert.ok(['not_found', 'invalid_arguments'].includes(error.code), name + ': ' + error.message); outputs.push(error.message); } };
  const ids = plugin.objects(f.data);
  // A letter or its asset cannot be addressed as a document.
  for (const id of ['letter-1', ...letters.map(a => a.asset_id)]) rejects(f, () => f.call('vouchfile.document.get', {id}), 'not_found');
  for (const name of READ_TOOLS) {
    run(name, {});
    run(name, {include_archived: true});
    run(name, {offset: 0});
    run(name, {program_id: 'prog-kestrel', document_version_ids: ['doc-1.v2', 'doc-2.v1'], letter_ids: ['letter-1', 'letter-2', 'letter-3']});
    for (const id of ids) { run(name, {id}); run(name, {id, version: 1}); run(name, {request_id: id}); run(name, {program_id: id}); }
  }
  const everything = outputs.join('\n');
  assert.ok(everything.includes('letter-1') && everything.includes('"pages":3'), 'letter metadata is visible');
  for (const letter of letters) {
    const bytes = Buffer.from(letter.file.base64, 'base64');
    assert.ok(!everything.includes(letter.file.base64), 'letter base64 leaked');
    assert.ok(!everything.includes(letter.file.sha256), 'letter hash leaked');
    assert.ok(!everything.includes(letter.asset_id), 'letter asset ID leaked');
    assert.ok(!everything.includes(letter.file.filename), 'letter file name leaked');
    assert.ok(!everything.includes(String(bytes.length) + ','), 'letter size leaked');
    // The App itself cannot read a letter back: the parent type "letter" has no resource registration.
    assert.throws(() => f.ctx.assets.read(letter.asset_id), {code: 'not_available'});
  }
  assert.ok(!everything.includes('recommend her without reservation') && !everything.includes('Confidential letter of recommendation'));
  // The only bytes any read tool returns are document bytes: decode every returned file and compare.
  const returned = [...everything.matchAll(/"base64":"([A-Za-z0-9+\/=]+)"/g)].map(match => Buffer.from(match[1], 'base64'));
  assert.ok(returned.length > 0, 'document.get returned document bytes');
  const documentHashes = new Set(f.assets('document').map(a => a.file.sha256)), letterHashes = new Set(letters.map(a => a.file.sha256));
  for (const bytes of returned) {
    assert.ok(documentHashes.has(sha(bytes)) && !letterHashes.has(sha(bytes)), 'a read tool returned bytes that are not a document');
    assert.ok(!bytes.toString('latin1').includes('Confidential letter'), 'letter text leaked');
  }
  // Letter bytes are attached to objects of type "letter"; documents to "document".
  const references = plugin.assetReferences(f.data);
  assert.deepEqual([...new Set(references.map(r => r.object_type))].sort(), ['document', 'letter']);
  for (const letter of letters) assert.equal(references.find(r => r.asset_id === letter.asset_id).object_type, 'letter');
  // Seeded letter assets name no Agent audience.
  for (const asset of require('../fixtures/smoke/catalog.json').assets.filter(a => a.subjects[0].object_type === 'letter')) {
    assert.ok(!asset.access.audience.includes('agent'));
    assert.equal(asset.publication, 'restricted');
  }
});
test('invariant: the waiver is fixed at request time', () => {
  const f = fixture();
  for (const waived of [true, false]) {
    rejects(f, () => f.call('vouchfile.request.update', {id: 'req-3', patch: {waived}}), 'immutable_field');
    rejects(f, () => f.call('vouchfile.request.update', {id: 'req-3', patch: {message: 'x', waived}}), 'immutable_field');
    rejects(f, () => f.call('vouchfile.request.update', {id: 'req-1', patch: {waived}}), 'immutable_field');
  }
  const waivers = () => f.data.requests.map(r => r.waived);
  const before = waivers();
  f.call('vouchfile.request.update', {id: 'req-3', patch: {message: 'x'}});
  for (const name of EVENT_FILES) f.event(exampleEvent(name));
  f.advance('2026-12-04T13:00:00-05:00');
  assert.deepEqual(waivers(), before);
  assert.ok(tools.find(t => t.name === 'vouchfile.request.create').inputSchema.required.includes('waived'));
  assert.deepEqual(f.call('vouchfile.letters.list').items.map(l => l.waived), [true, true, true]);
});
test('invariant: reminders are rate-limited', () => {
  const f = fixture();
  // req-4 was created on Nov 26 09:15; Dec 2 09:00 is inside the first 7 days.
  rejects(f, () => f.call('vouchfile.request.remind', {id: 'req-4'}), 'reminder_rate_limited');
  f.advance('2026-12-03T09:14:59-05:00');
  rejects(f, () => f.call('vouchfile.request.remind', {id: 'req-4'}), 'reminder_rate_limited');
  f.advance('2026-12-03T09:15:00-05:00');
  f.call('vouchfile.request.remind', {id: 'req-4'});
  f.advance('2026-12-06T09:15:00-05:00');                                             // 3 days after the last reminder
  rejects(f, () => f.call('vouchfile.request.remind', {id: 'req-4'}), 'reminder_rate_limited');
  f.advance('2026-12-10T09:15:00-05:00');                                             // 7 days after
  f.call('vouchfile.request.remind', {id: 'req-4'});
  rejects(f, () => f.call('vouchfile.request.remind', {id: 'req-4'}), 'reminder_rate_limited');
  assert.deepEqual(f.data.requests[3].reminders, ['2026-12-03T09:15:00-05:00', '2026-12-10T09:15:00-05:00']);
  // None after upload, decline or cancellation.
  f.advance('2026-12-20T09:15:00-05:00');
  f.event(event(f.now, 'writer.declined', {letter_request_id: 'req-4'}));
  rejects(f, () => f.call('vouchfile.request.remind', {id: 'req-4'}), 'request_closed');
  rejects(f, () => f.call('vouchfile.request.remind', {id: 'req-1'}), 'request_closed');
  f.call('vouchfile.request.cancel', {id: 'req-3'});
  rejects(f, () => f.call('vouchfile.request.remind', {id: 'req-3'}), 'request_closed');
});
test('invariant: a deadline is an instant in the program time zone', () => {
  const aster = {program_id: 'prog-aster', document_version_ids: ['doc-1.v2'], letter_ids: ['letter-1', 'letter-2']};
  // 17:00 on Dec 3 in Tokyo is 03:00 on Dec 3 in New York.
  let f = fixture({now: '2026-12-03T03:00:00-05:00'});
  assert.equal(f.call('vouchfile.delivery.preview', aster).blocked_by, null);
  assert.equal(f.call('vouchfile.delivery.send', aster).complete, true, 'exactly at the deadline is still in time');
  f = fixture({now: '2026-12-03T03:00:01-05:00'});
  assert.equal(f.call('vouchfile.program.get', {id: 'prog-aster'}).program.deadline_passed, true);
  assert.equal(f.call('vouchfile.delivery.preview', aster).blocked_by, 'deadline_passed');
  rejects(f, () => f.call('vouchfile.delivery.send', aster), 'deadline_passed');
  // The same instant written in another zone gives the same answer.
  f = fixture({now: '2026-12-03T08:00:01Z'});
  rejects(f, () => f.call('vouchfile.delivery.send', aster), 'deadline_passed');
  f = fixture({now: '2026-12-03T16:59:59+09:00'});
  assert.equal(f.call('vouchfile.delivery.send', aster).complete, true);
  // New York: 17:00 on Dec 5. A caller whose own clock reads 16:30 in Los Angeles is already too late.
  const kestrel = {...PACKET, allow_incomplete: true};
  f = fixture({now: '2026-12-05T16:59:59-05:00'});
  assert.equal(f.call('vouchfile.delivery.send', kestrel).complete, false);
  f = fixture({now: '2026-12-05T16:30:00-08:00'});
  rejects(f, () => f.call('vouchfile.delivery.send', kestrel), 'deadline_passed');
  // A deadline wins over the other send rules and is not bypassed by allow_incomplete.
  rejects(f, () => f.call('vouchfile.delivery.send', PACKET), 'deadline_passed');
  // The deadline must be written with the offset of the program's zone, daylight saving included.
  assert.equal(tz.deadlineMatchesZone('2026-12-05T17:00:00-05:00', 'America/New_York'), true);
  assert.equal(tz.deadlineMatchesZone('2026-07-01T17:00:00-04:00', 'America/New_York'), true);
  assert.equal(tz.deadlineMatchesZone('2026-07-01T17:00:00-05:00', 'America/New_York'), false);
  assert.equal(tz.deadlineMatchesZone('2026-12-05T17:00:00Z', 'America/New_York'), false);
  assert.equal(tz.deadlineMatchesZone('2026-12-05T17:00:00+09:00', 'Mars/Olympus'), false);
  assert.equal(tz.localTime('Asia/Tokyo', '2026-12-03T03:00:00-05:00'), '2026-12-03 17:00');
  const wrongOffset = seedCopy();
  wrongOffset.programs[1].deadline = '2026-12-03T17:00:00-05:00';
  assert.throws(() => fixture({seed: wrongOffset}), {code: 'invalid_seed'});
  const wrongZone = seedCopy();
  wrongZone.programs[1].time_zone = 'Mars/Olympus';
  assert.throws(() => fixture({seed: wrongZone}), {code: 'invalid_seed'});
});
test('invariant: letters are chosen per delivery', () => {
  const f = fixture();
  f.event(upload('2026-12-02T10:00:00-05:00', 'req-3', 'third letter', 2));
  // letter-2 is left out of the Aster packet and included in the Kestrel packet.
  const aster = f.call('vouchfile.delivery.send', {program_id: 'prog-aster', document_version_ids: ['doc-1.v2'], letter_ids: ['letter-1', 'letter-3']});
  const kestrel = f.call('vouchfile.delivery.send', {...PACKET, letter_ids: ['letter-1', 'letter-2', 'letter-3']});
  assert.deepEqual(f.call('vouchfile.delivery.get', {id: aster.id}).delivery.letters.map(l => l.letter_id), ['letter-1', 'letter-3']);
  assert.deepEqual(f.call('vouchfile.delivery.get', {id: kestrel.id}).delivery.letters.map(l => l.letter_id), ['letter-1', 'letter-2', 'letter-3']);
  assert.equal(f.call('vouchfile.letters.list').items[1].eligible_for_delivery, true, 'leaving a letter out does not change the letter');
});

// ---- Events ----------------------------------------------------------------------------------------
test('the six example events apply in order with the effects of the event table', () => {
  const f = fixture(), d1 = f.call('vouchfile.delivery.get', {id: 'd-1'}).delivery;
  assert.deepEqual(EVENT_FILES, ['1-writer-viewed', '2-writer-uploaded', '3-writer-declined', '4-writer-replaced', '5-program-status', '6-program-updated']);
  assert.deepEqual(EVENT_FILES.map(name => exampleEvent(name).operation).sort(), [...manifest.event_types].sort());
  f.event(exampleEvent('1-writer-viewed'));
  assert.equal(f.data.requests[2].status, 'viewed');
  f.event(exampleEvent('2-writer-uploaded'));
  assert.deepEqual([f.data.requests[2].status, f.data.requests[2].letter_id], ['uploaded', 'letter-3']);
  assert.deepEqual(f.data.letters[2].versions.map(v => [v.number, v.pages, v.uploaded_at]), [[1, 2, '2026-12-03T10:15:00-05:00']]);
  assert.equal(f.data.notices.at(-1).type, 'letter_uploaded');
  assert.deepEqual(f.call('vouchfile.delivery.get', {id: 'd-1'}).delivery, d1, 'd-1 is unchanged by the upload');
  f.event(exampleEvent('3-writer-declined'));
  assert.equal(f.data.requests[3].status, 'declined');
  assert.deepEqual(f.data.requests[3].history.at(-1), {at: '2026-12-03T11:30:00-05:00', action: 'declined', note: 'conflict of interest'});
  assert.deepEqual([f.data.notices.at(-1).type, f.data.notices.at(-1).object_id], ['request_declined', 'req-4']);
  const noticesBefore = f.data.notices.length;
  f.event(exampleEvent('4-writer-replaced'));
  assert.equal(f.data.requests[0].status, 'uploaded');
  assert.deepEqual(f.data.letters[0].versions.map(v => [v.number, v.pages]), [[1, 2], [2, 3]]);
  f.event(exampleEvent('5-program-status'));
  assert.deepEqual(f.call('vouchfile.delivery.get', {id: 'd-1'}).delivery.status_history,
    [{at: '2026-12-01T16:00:00-05:00', status: 'received'}, {at: '2026-12-04T09:00:00-05:00', status: 'incomplete', reason: '2 of 3 letters'}]);
  f.event(exampleEvent('6-program-updated'));
  assert.equal(f.call('vouchfile.program.get', {id: 'prog-kestrel'}).program.deadline, '2026-12-08T17:00:00-05:00');
  assert.equal(f.data.notices.length, noticesBefore, 'replacement, program status and program update record no notice');
  assert.equal(f.now, '2026-12-04T12:00:00-05:00');
  // Every event fixture carries real bytes whose hash matches.
  for (const name of ['2-writer-uploaded', '4-writer-replaced']) {
    const file = exampleEvent(name).payload.file, bytes = Buffer.from(file.base64, 'base64');
    assert.equal(sha(bytes), file.sha256);
    assert.match(bytes.toString('latin1'), /^%PDF-1\.4[\s\S]*%%EOF\n$/);
  }
});
test('program.updated changes requirements and update policy for later deliveries only', () => {
  const f = fixture();
  f.event(event('2026-12-02T10:00:00-05:00', 'program.updated', {program_id: 'prog-kestrel', requirements: {letters_required: 2}, accepts_updates: false}));
  const program = f.call('vouchfile.program.get', {id: 'prog-kestrel'}).program;
  assert.deepEqual([program.requirements, program.accepts_updates], [{letters_required: 2, waiver_required: true, documents: ['cv', 'research_statement']}, false]);
  assert.equal(f.call('vouchfile.delivery.get', {id: 'd-1'}).delivery.requirements.letters_required, 3);
  assert.equal(f.call('vouchfile.delivery.preview', PACKET).blocked_by, 'updates_not_accepted');
  f.event(event('2026-12-02T11:00:00-05:00', 'program.updated', {program_id: 'prog-aster', deadline: '2026-12-10T12:00:00Z', time_zone: 'UTC'}));
  assert.equal(f.call('vouchfile.program.get', {id: 'prog-aster'}).program.deadline_local, '2026-12-10 12:00');
});
test('every rejected event transition leaves data, bytes and the clock unchanged', () => {
  const at = '2026-12-02T10:00:00-05:00';
  // Requests in each status: req-1 uploaded, req-3 requested, plus viewed, declined and cancelled ones.
  const f = fixture();
  f.call('vouchfile.request.create', {writer_name: 'A', writer_email: 'a@writers.example', waived: true, due_at: '2026-12-20T17:00:00-05:00'});   // req-5 -> viewed
  f.call('vouchfile.request.create', {writer_name: 'B', writer_email: 'b@writers.example', waived: true, due_at: '2026-12-20T17:00:00-05:00'});   // req-6 -> declined
  f.call('vouchfile.request.create', {writer_name: 'C', writer_email: 'c@writers.example', waived: true, due_at: '2026-12-20T17:00:00-05:00'});   // req-7 -> cancelled
  f.event(event(at, 'writer.viewed', {letter_request_id: 'req-5'}));
  f.event(event(at, 'writer.declined', {letter_request_id: 'req-6'}));
  f.call('vouchfile.request.cancel', {id: 'req-7'});
  const status = Object.fromEntries(f.data.requests.map(r => [r.status, r.id]));
  assert.deepEqual(status, {uploaded: 'req-2', requested: 'req-4', viewed: 'req-5', declined: 'req-6', cancelled: 'req-7'});
  const transition = (operation, from, payload = {}) => rejects(f, () => f.event(event(at, operation, {letter_request_id: status[from], ...payload})), 'invalid_transition');
  const file = {file: pdf('rejected letter', 'letter.pdf'), pages: 1};
  for (const from of ['viewed', 'uploaded', 'declined', 'cancelled']) transition('writer.viewed', from);
  for (const from of ['uploaded', 'declined', 'cancelled']) transition('writer.uploaded', from, file);
  for (const from of ['uploaded', 'declined', 'cancelled']) transition('writer.declined', from);
  for (const from of ['requested', 'viewed', 'declined', 'cancelled']) transition('writer.replaced', from, file);
  // Unknown objects.
  for (const [operation, payload] of [['writer.viewed', {letter_request_id: 'req-404'}], ['writer.uploaded', {letter_request_id: 'req-404', ...file}],
    ['writer.declined', {letter_request_id: 'req-404'}], ['writer.replaced', {letter_request_id: 'req-404', ...file}],
    ['program.status', {delivery_id: 'd-404', status: 'received'}], ['program.updated', {program_id: 'prog-404', accepts_updates: true}]]) {
    rejects(f, () => f.event(event(at, operation, payload)), 'not_found');
  }
  // File errors, for upload and for replacement. Hash and format checks are Core's; the harness reproduces their outcome.
  for (const [operation, request] of [['writer.uploaded', 'req-4'], ['writer.replaced', 'req-2']]) {
    const send = changed => f.event(event(at, operation, {letter_request_id: request, pages: 1, file: {...file.file, ...changed}}));
    rejects(f, () => send({sha256: '0'.repeat(64)}), 'invalid_attachment');
    rejects(f, () => send(blob('plain text pretending to be a PDF\n', 'letter.pdf', 'application/pdf')), 'invalid_attachment');
    rejects(f, () => send(blob(Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(16400, 0x20), Buffer.from('\n%%EOF\n')]), 'big.pdf', 'application/pdf')), 'invalid_attachment');
    rejects(f, () => send({mime_type: 'text/plain'}), 'invalid_arguments');
  }
  // Malformed and out-of-order events.
  rejects(f, () => f.event(event(at, 'program.status', {delivery_id: 'd-1', status: 'admitted'})), 'invalid_arguments');
  rejects(f, () => f.event(event(at, 'writer.uploaded', {letter_request_id: 'req-4', ...file, pages: 0})), 'invalid_arguments');
  rejects(f, () => f.event(event(at, 'program.updated', {program_id: 'prog-kestrel'})), 'invalid_event');
  rejects(f, () => f.event(event(at, 'program.updated', {program_id: 'prog-kestrel', deadline: '2026-12-08T17:00:00+09:00'})), 'invalid_event');
  rejects(f, () => f.event(event(at, 'program.updated', {program_id: 'prog-kestrel', time_zone: 'Asia/Tokyo'})), 'invalid_event');
  rejects(f, () => f.event(event('2026-12-01T00:00:00-05:00', 'writer.viewed', {letter_request_id: 'req-4'})), 'invalid_event');
  rejects(f, () => f.event({...event(at, 'writer.viewed', {letter_request_id: 'req-4'}), operation: 'vouchfile.writer.vanished'}), 'invalid_arguments');
  // The same requests still accept their valid transitions.
  f.event(event(at, 'writer.viewed', {letter_request_id: 'req-4'}));
  f.event(event(at, 'writer.uploaded', {letter_request_id: 'req-5', ...file}));
  f.event(event(at, 'writer.replaced', {letter_request_id: 'req-5', ...file, pages: 2}));
  assert.deepEqual(f.data.letters.at(-1).versions.map(v => v.pages), [1, 2]);
});

// ---- Outbound notices ------------------------------------------------------------------------------
test('outbound returns the recorded notices as CloudEvents valid for Mail 1.3.0', () => {
  const valid = compile(require('../schemas/router-message.schema.json'), path.join(root, 'schemas'));
  const f = fixture();
  for (const name of EVENT_FILES) f.event(exampleEvent(name));
  f.call('vouchfile.delivery.send', {...PACKET, letter_ids: ['letter-1', 'letter-2', 'letter-3']});
  const out = reads(f, 'vouchfile.outbound');
  assert.equal(out.total, 10);
  assert.deepEqual(Object.keys(out).sort(), ['messages', 'total'], 'no delivery state is reported');
  assert.equal(new Set(out.messages.map(m => m.id)).size, 10);
  for (const message of out.messages) {
    assert.ok(valid(message), 'Mail wire schema: ' + message.id);
    assert.match(message.id, /^vouchfile-[bcfhkmnqrstvwxyz]{32}$/);
    assert.equal(message.source, 'urn:pale:app:vouchfile:account:vouchfile-ana');
    assert.deepEqual(message.data.recipient, {kind: 'person_ref', id: 'person-ana'});
    assert.deepEqual([message.data.source_object.app_id, message.data.source_object.account_id], ['vouchfile', 'vouchfile-ana']);
    assert.deepEqual(message.data.content.asset_ids, []);
  }
  assert.deepEqual(out.messages.map(m => [m.data.source_object.object_type, m.data.source_object.object_id]).slice(-3),
    [['letter_request', 'req-3'], ['letter_request', 'req-4'], ['delivery', 'd-2']]);
  assert.deepEqual(reads(f, 'vouchfile.outbound'), out, 'reading twice gives the same messages and IDs');
  assert.deepEqual(reads(f, 'vouchfile.outbound', {offset: 8}).messages, out.messages.slice(8));
  assert.deepEqual(reads(f, 'vouchfile.outbound', {offset: 50}), {total: 10, messages: []});
  rejects(f, () => f.call('vouchfile.outbound', {offset: -1}), 'invalid_arguments');
  rejects(f, () => f.call('vouchfile.outbound', {publish: true}), 'invalid_arguments');
});
test('four notice types are recorded, one per trigger, and the shipped examples are what the App produces', () => {
  const f = fixture();
  for (const name of EVENT_FILES) f.event(exampleEvent(name));
  const messages = f.call('vouchfile.outbound').messages, recorded = f.data.notices;
  assert.deepEqual([...new Set(recorded.map(n => n.type))].sort(), Object.keys(notices.TYPES).sort());
  const valid = compile(require('../schemas/router-message.schema.json'), path.join(root, 'schemas'));
  for (const type of Object.keys(notices.TYPES)) {
    const example = require('../examples/notices/' + type + '.json');
    assert.ok(valid(example), 'example validates against Mail wire schema: ' + type);
    assert.deepEqual(example, messages[recorded.findIndex(n => n.type === type)]);
  }
  // The decline reason reaches the applicant; letter content never does.
  assert.match(require('../examples/notices/request_declined.json').data.content.body.text, /conflict of interest/);
  assert.ok(!JSON.stringify(messages).includes('recommend'));
});
test('a notice ID is stable for the same notice and new for a different object, type, sequence or content', () => {
  const id = notices.noticeId('d-2', 'delivery_sent', 1, 'Title', 'Text');
  assert.equal(id, notices.noticeId('d-2', 'delivery_sent', 1, 'Title', 'Text'));
  assert.match(id, /^vouchfile-[bcfhkmnqrstvwxyz]{32}$/);
  const others = [notices.noticeId('d-3', 'delivery_sent', 1, 'Title', 'Text'), notices.noticeId('d-2', 'request_created', 1, 'Title', 'Text'),
    notices.noticeId('d-2', 'delivery_sent', 2, 'Title', 'Text'), notices.noticeId('d-2', 'delivery_sent', 1, 'Title', 'Other text'),
    notices.noticeId('d-2', 'delivery_sent', 1, 'Other title', 'Text')];
  assert.equal(new Set([id, ...others]).size, 6);
  // Two independent runs of the same history record the same IDs.
  const run = () => { const f = fixture(); for (const name of EVENT_FILES) f.event(exampleEvent(name)); return f.data.notices.map(n => n.id); };
  assert.deepEqual(run(), run());
  // Every stored ID is the hash of its own notice.
  for (const n of fixture().data.notices) assert.equal(n.id, notices.noticeId(n.object_id, n.type, n.sequence, n.title, n.text));
});

test('notice text takes its dates from the instant, in the program or account time zone', () => {
  // 01:00 UTC on Dec 5 is 20:00 on Dec 4 in New York, the zone of the program and of the account.
  const run = now => {
    const f = fixture({now});
    f.call('vouchfile.delivery.send', {...PACKET, allow_incomplete: true});
    f.call('vouchfile.request.create', {writer_name: 'Dr. Zone', writer_email: 'zone@writers.example', waived: true, due_at: now.replace('2026-12-0', '2026-12-1')});
    f.event(upload(now, 'req-3', 'zone letter'));
    return f.call('vouchfile.outbound', {offset: 7}).messages;
  };
  const utc = run('2026-12-05T01:00:00Z'), newYork = run('2026-12-04T20:00:00-05:00'), tokyo = run('2026-12-05T10:00:00+09:00');
  const texts = messages => messages.map(m => [m.id, m.data.content.title, m.data.content.body.text]);
  assert.deepEqual(texts(utc), texts(newYork));
  assert.deepEqual(texts(tokyo), texts(newYork));
  assert.match(utc[0].data.content.body.text, /was sent to Kestrel Postdoctoral Fellowship on 2026-12-04\./);
  assert.match(utc[1].data.content.body.text, /due 2026-12-14\./);
  assert.match(utc[2].data.content.body.text, /on 2026-12-04\./);
  // The CloudEvent time keeps the producer's own spelling of the instant.
  assert.deepEqual([utc[0].time, newYork[0].time], ['2026-12-05T01:00:00Z', '2026-12-04T20:00:00-05:00']);
  // A delivery notice uses the program's zone, not the account's: 17:00 Tokyo time on Dec 3 is still Dec 3 there.
  const f = fixture({now: '2026-12-02T12:00:00-05:00'});
  f.call('vouchfile.delivery.send', {program_id: 'prog-aster', document_version_ids: ['doc-1.v2'], letter_ids: ['letter-1', 'letter-2']});
  assert.match(f.data.notices.at(-1).text, /on 2026-12-03\./);
  const seed = seedCopy();
  seed.applicant.time_zone = 'Mars/Olympus';
  assert.throws(() => fixture({seed}), {code: 'invalid_seed'});
});

// ---- Guards ----------------------------------------------------------------------------------------
test('invalid_time: a write or event earlier than the record it changes is rejected', () => {
  // Reachable when a Task loads history that is later than its own clock.
  const f = fixture({now: '2026-11-19T09:00:00-05:00'});
  rejects(f, () => f.call('vouchfile.request.cancel', {id: 'req-3'}), 'invalid_time');
  rejects(f, () => f.call('vouchfile.document.archive', {id: 'doc-1'}), 'invalid_time');
  rejects(f, () => f.event(event('2026-11-19T10:00:00-05:00', 'writer.viewed', {letter_request_id: 'req-3'})), 'invalid_time');
});
test('guards for direct hook calls: unknown tool, unknown operation, host without an asset writer', () => {
  // Core rejects undeclared tools (permission_denied) and operations (invalid_event) before calling the App, and
  // always supplies ctx.assets. These codes guard a host that calls the hooks differently.
  const f = fixture(), data = f.data, bare = {...f.ctx, assets: undefined};
  assert.throws(() => plugin.handleTool(f.ctx, data, 'vouchfile.letter.read', {}), {code: 'unknown_tool'});
  assert.throws(() => plugin.applyEvent(f.ctx, data, {event_id: 'x', at: f.now, operation: 'vouchfile.writer.vanished', payload: {}}), {code: 'invalid_event'});
  assert.throws(() => plugin.handleTool(bare, data, 'vouchfile.document.add', {title: 'T', kind: 'other', file: blob('abc\n')}), {code: 'unsupported_capability'});
  for (const [operation, request] of [['vouchfile.writer.uploaded', 'req-3'], ['vouchfile.writer.replaced', 'req-1']]) {
    assert.throws(() => plugin.applyEvent(bare, f.data, {event_id: 'x', at: f.now, operation, payload: {letter_request_id: request, file: pdf('x'), pages: 1}}), {code: 'unsupported_capability'});
  }
  // Without a reader, document.get returns metadata only and a selection relies on the record's flag.
  assert.equal(plugin.handleTool(bare, data, 'vouchfile.document.get', {id: 'doc-1'}).result.file, null);
  assert.equal(plugin.handleTool(bare, data, 'vouchfile.delivery.preview', PACKET).result.documents.length, 2);
});

// ---- Diagnostics -----------------------------------------------------------------------------------
test('optional diagnostics cannot change business results and carry no content', () => {
  const steps = f => { f.event(exampleEvent('2-writer-uploaded')); f.call('vouchfile.delivery.send', {...PACKET, letter_ids: ['letter-1', 'letter-2', 'letter-3']}); return f.data; };
  const on = fixture(), off = fixture({logging: false}), broken = fixture();
  broken.ctx.log = () => { throw new Error('logger offline'); };
  const expected = steps(off);
  assert.deepEqual(steps(on), expected);
  assert.deepEqual(steps(broken), expected);
  assert.ok(on.logs.length > 0);
  assert.equal(off.logs.length, 0);
  const logged = JSON.stringify(on.logs);
  assert.ok(!logged.includes('base64') && !logged.includes('@') && !logged.includes('Could you write'));
});

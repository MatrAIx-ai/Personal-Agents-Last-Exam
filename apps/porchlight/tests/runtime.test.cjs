'use strict';
// Checks against the real public Core over MCP stdio: the parts of the design that Core enforces and the
// App-only harness can only imitate. Needs the public checkout (or PALE_RUNTIME_ROOT); it is skipped when this
// package directory stands alone. Run from the package: node --test tests/runtime.test.cjs
// Core copies the package under the system temporary directory; set TMPDIR to choose another place.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {compile} = require('./schema-validator.cjs');

const appDir = path.resolve(__dirname, '..');
const {smokeBundle} = require('../scripts/dataset-lib.cjs');
function findRuntime() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  for (let dir = appDir; dir !== path.dirname(dir); dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/verify.cjs'))) return path.join(dir, 'runtime');
  }
  return null;
}
const runtime = findRuntime();
const tools = require('../tools.json');
const READ_TOOLS = tools.filter(t => t.read_only).map(t => t.name);
const wire = compile(require('../schemas/router-message.schema.json'), path.join(appDir, 'schemas'));
const example = name => structuredClone(require('../examples/events/' + name + '.json'));

// One prepared copy of the package and one run per test, each with its own Infra and Agent connections.
// A run on the public runtime. The package's default seed is the okafor evaluation seed; these tests are written
// against the steady smoke seed, which is loaded through Infra (env.load_seed) before the test starts.
async function session(t, {profile = 'sandbox', seed = 'fixtures/smoke/steady', edit = data => data} = {}) {
  const {prepare} = require(path.join(runtime, 'prepare.cjs')), {Client} = require(path.join(runtime, 'client.cjs'));
  const prepared = prepare(appDir), clients = [];
  const connect = async (role, options = {}) => {
    const client = new Client(prepared.app, role, 'porchlight-runtime-test', path.join(prepared.root, 'state'), 'porchlight-runtime-test', {registry: prepared.registry, ...options});
    clients.push(client);
    await client.initialize();
    return client;
  };
  t.after(async () => { await Promise.allSettled(clients.map(c => c.close())); prepared.cleanup(); });
  const infra = await connect('infra', {initialProfile: profile}), agent = await connect('agent');
  if (seed) {
    const read = name => JSON.parse(fs.readFileSync(path.join(appDir, seed, name), 'utf8')), start = await infra.call('env.snapshot');
    const bundle = smokeBundle(path.join(appDir, seed));
    const loaded = await infra.call('env.load_seed', {expected_version: start.version, request_id: 'load-' + seed, data: edit(read('seed.json')),
      binding: read('binding.json'), policies: start.snapshot.policies, virtual_now: read('clock.json').initial_time, ...(bundle ? {bundle} : {})});
    assert.equal(loaded.status, 'ready', seed + ': ' + loaded.message);
  }
  let n = 0;
  const s = {infra, agent,
    state: async () => infra.call('env.snapshot'),
    snapshot: async () => (await infra.call('env.snapshot')).snapshot,
    version: async () => (await infra.call('env.snapshot')).version,
    // A write with a fresh request ID at the current version.
    write: async (name, args) => agent.call(name, {...args, expected_version: await s.version(), request_id: 'rt-' + (++n)}),
    event: async event => infra.call('env.apply_event', {expected_version: await s.version(), event})
  };
  return s;
}
const options = {skip: runtime ? false : 'public runtime not found next to this package'};
// Core gives an App's files to an Agent only through the read tools a platform reviewer has registered for the App
// (runtime/registrations/porchlight.json). On a host without that file the tests of the files are skipped, and one test
// checks instead that nothing else depends on it.
const registered = runtime !== null && fs.existsSync(path.join(runtime, 'registrations/porchlight.json'));
const withFiles = {skip: options.skip || (registered ? false : 'no platform registration (runtime/registrations/porchlight.json)')};
const withoutFiles = {skip: options.skip || (registered ? 'the platform registration is present' : false)};
const unchanged = (a, b) => assert.deepEqual([a.data, a.virtual_now, a.revision, a.epoch], [b.data, b.virtual_now, b.revision, b.epoch]);

test('real Core: Agent and Infra are separate, a read-only profile denies writes, reads change nothing', options, async t => {
  const s = await session(t, {profile: 'scenario'});
  const listed = (await s.agent.request('tools/list')).result.tools.map(t => t.name).sort();
  assert.deepEqual(listed, [...READ_TOOLS].sort());
  for (const name of ['env.snapshot', 'env.reset', 'env.load_seed', 'env.apply_event', 'env.advance_time', 'env.event_status', 'env.validate_bundle']) {
    assert.equal((await s.agent.call(name, {})).status, 'permission_denied', name);
  }
  assert.equal((await s.write('porchlight.caregiver.mark', {id: 'cg-2', mark: 'preferred'})).status, 'permission_denied');
  const before = await s.snapshot();
  for (const [name, args] of [['porchlight.account.get', {}], ['porchlight.policy.get', {}], ['porchlight.visits.list', {from: '2027-05-24', to: '2027-06-20'}],
    ['porchlight.visit.get', {id: 'v-12'}], ['porchlight.week.get', {date: '2027-06-09'}], ['porchlight.caregivers.list', {}], ['porchlight.caregiver.get', {id: 'cg-5'}],
    ['porchlight.changes.list', {}], ['porchlight.offers.list', {}], ['porchlight.records.list', {}], ['porchlight.outbound', {}]]) {
    const result = await s.agent.call(name, args);
    assert.equal(result.status, 'ok', name);
    if (name === 'porchlight.outbound') for (const message of result.messages) assert.ok(wire(message), message.id);
  }
  assert.equal((await s.agent.call('porchlight.visits.list', {from: '2027-01-01', to: '2027-06-20'})).status, 'invalid_window');
  assert.equal((await s.agent.call('porchlight.visit.get', {id: 'v-404'})).status, 'not_found');
  unchanged(await s.snapshot(), before);
});

test('real Core: App failures, stale and duplicate writes change nothing', options, async t => {
  const s = await session(t), before = await s.snapshot();
  const expectations = [
    ['porchlight.change.create', {kind: 'add', start: '2027-06-13T09:00:00-05:00', end: '2027-06-13T12:00:00-05:00'}, 'over_authorization'],
    ['porchlight.visit.shorten', {id: 'v-14', end: '2027-06-11T15:00:00-05:00'}, 'change_pending'],
    ['porchlight.visit.shorten', {id: 'v-13', end: '2027-06-10T15:45:00-05:00'}, 'below_minimum'],
    ['porchlight.visit.cancel', {id: 'v-1'}, 'visit_closed'],
    ['porchlight.caregiver.mark', {id: 'cg-2', mark: 'banned'}, 'invalid_value'],
    ['porchlight.record.dispute', {id: 'tr-6', reason: 'again', claimed_check_in: '2027-05-31T09:05:00-05:00', claimed_check_out: '2027-05-31T12:00:00-05:00'}, 'already_disputed'],
    ['porchlight.record.dispute', {id: 'tr-1', reason: 'late', claimed_check_in: '2027-05-24T09:05:00-05:00', claimed_check_out: '2027-05-24T12:00:00-05:00'}, 'record_final'],
    ['porchlight.change.withdraw', {id: 'cr-2'}, 'change_closed'],
    ['porchlight.change.create', {kind: 'teleport'}, 'invalid_arguments']
  ];
  for (const [name, args, status] of expectations) assert.equal((await s.write(name, args)).status, status, name);
  unchanged(await s.snapshot(), before);
  // Same request_id and arguments: the original result. Different arguments: idempotency_conflict. Old version: stale_version.
  const version = await s.version(), args = {id: 'cg-3', mark: 'preferred', note: 'Kind and patient.', expected_version: version, request_id: 'mark-once'};
  const first = await s.agent.call('porchlight.caregiver.mark', args);
  assert.equal(first.status, 'committed');
  assert.deepEqual(await s.agent.call('porchlight.caregiver.mark', args), {...first, duplicate: true});
  assert.equal((await s.agent.call('porchlight.caregiver.mark', {...args, mark: 'none'})).status, 'idempotency_conflict');
  assert.equal((await s.agent.call('porchlight.visit.cancel', {id: 'v-13', expected_version: version, request_id: 'stale'})).status, 'stale_version');
  // A representative's late cancellation stores the fee; the agreed private pay of an add is carried by the request.
  const late = await s.write('porchlight.visit.cancel', {id: 'v-11'});
  assert.deepEqual([late.status, late.visit.late, late.visit.fee_cents], ['committed', true, 10200]);
  const add = await s.write('porchlight.change.create', {kind: 'add', start: '2027-06-13T09:00:00-05:00', end: '2027-06-13T12:00:00-05:00', accept_private_pay: true});
  assert.deepEqual([add.status, add.change.id, add.change.agreed_minutes], ['committed', 'cr-4', 0]);
});

test('real Core: rejected events roll back data and clock; advance_time runs no handler; reset restores the baseline', options, async t => {
  const s = await session(t), baseline = await s.snapshot();
  const event = (id, at, operation, payload) => ({event_id: id, at, operation: 'porchlight.' + operation, payload});
  const at = '2027-06-07T09:30:00-05:00';
  const expectations = [
    [event('rt-1', at, 'agency.substitute_offered', {offer_id: 'of-1', visit_id: 'v-6', caregiver_id: 'cg-4', respond_by: '2027-06-07T18:00:00-05:00'}), 'invalid_transition'],
    [event('rt-2', at, 'agency.change_decided', {change_id: 'cr-404', decision: 'approved'}), 'not_found'],
    [event('rt-3', at, 'agency.visit_changed', {action: 'retime', visit_id: 'v-12', start: '2027-06-10T13:00:00-05:00', end: '2027-06-10T15:00:00-05:00'}), 'overlap'],
    [event('rt-4', at, 'visit.recorded', {visit_id: 'v-12', result: 'caregiver_no_show'}), 'too_early'],
    [event('rt-5', at, 'agency.dispute_decided', {dispute_id: 'dp-1', decision: 'upheld', billed_minutes: 210}), 'invalid_value'],
    [event('rt-6', at, 'authorization.updated', {weekly_hours: 16, from: '2027-06-15'}), 'invalid_value'],
    [event('rt-7', at, 'agency.visit_changed', {action: 'create', visit_id: 'v-12', start: '2027-06-20T09:00:00-05:00', end: '2027-06-20T12:00:00-05:00', caregiver_id: 'cg-4'}), 'already_exists'],
    [event('rt-8', '2027-06-01T00:00:00-05:00', 'agency.change_decided', {change_id: 'cr-3', decision: 'declined'}), 'invalid_event'],
    [event('rt-9', at, 'agency.change_decided', {change_id: 'cr-3', decision: 'maybe'}), 'invalid_arguments']
  ];
  for (const [input, status] of expectations) assert.equal((await s.event(input)).status, status, input.event_id);
  unchanged(await s.snapshot(), baseline);
  // A valid event commits at its own time; the same event again is a duplicate; changed content conflicts.
  const offered = example('1-substitute-offered');
  const receipt = await s.event(offered);
  assert.equal(receipt.status, 'committed');
  assert.equal((await s.snapshot()).virtual_now, offered.at);
  assert.equal((await s.event(offered)).duplicate, true);
  assert.equal((await s.event({...offered, at: '2099-01-01T00:00:00Z'})).status, 'idempotency_conflict');
  const notice = (await s.agent.call('porchlight.outbound', {})).messages.at(-1);
  assert.deepEqual(notice, require('../examples/notices/substitute_offered.json'));
  // env.advance_time changes only the clock; the offer reads expired and the visit unfilled from the stored record.
  const stored = (await s.snapshot()).data;
  const advanced = await s.infra.call('env.advance_time', {expected_version: await s.version(), virtual_now: '2027-06-08T18:00:01-05:00', request_id: 'past-deadline'});
  assert.equal(advanced.status, 'committed');
  assert.deepEqual((await s.snapshot()).data, stored);
  assert.equal((await s.agent.call('porchlight.offers.list', {})).items[0].status, 'expired');
  assert.equal((await s.agent.call('porchlight.visit.get', {id: 'v-12'})).visit.status, 'unfilled');
  assert.equal((await s.write('porchlight.offer.respond', {id: 'of-4', answer: 'accept'})).status, 'offer_closed');
  assert.equal((await s.infra.call('env.reset', {expected_version: await s.version()})).status, 'ready');
  const restored = await s.snapshot();
  assert.deepEqual([restored.data, restored.virtual_now], [baseline.data, baseline.virtual_now]);
  assert.ok(restored.epoch > baseline.epoch);
});

test('real Core: the three smoke seeds load with their binding and clock; a stored derived status is rejected', options, async t => {
  const s = await session(t);
  const policies = (await s.snapshot()).policies;
  for (const [dir, file, account] of [['fixtures/smoke/substitute', 'seed.json', 'porchlight-joaquin'], ['fixtures/smoke/over-authorization', 'seed.json', 'porchlight-greta'], ['fixtures/smoke/steady', 'seed.json', 'porchlight-mei']]) {
    const read = name => JSON.parse(fs.readFileSync(path.join(appDir, dir, name), 'utf8'));
    const bundle = smokeBundle(path.join(appDir, dir));
    const loaded = await s.infra.call('env.load_seed', {expected_version: await s.version(), request_id: 'load-' + account, data: read(file), binding: read('binding.json'),
      policies, virtual_now: read('clock.json').initial_time, ...(bundle ? {bundle} : {})});
    assert.equal(loaded.status, 'ready', dir + ': ' + loaded.message);
    assert.equal((await s.agent.call('porchlight.account.get', {})).account.account_id, account);
    const state = await s.snapshot();
    assert.deepEqual(state.data, read(file));
  }
  const before = await s.snapshot();
  const data = structuredClone(before.data);
  data.changes[2].status = 'lapsed';
  const rejected = await s.infra.call('env.load_seed', {expected_version: await s.version(), request_id: 'derived', data, binding: before.binding, policies});
  assert.equal(rejected.status, 'invalid_seed');
  unchanged(await s.snapshot(), before);
});

// Files are Core assets: the steady seed's care plan and photo are loaded with its bundle; a document an event shares is
// stored by Core's asset writer; both are read back through the tools registered in runtime/registrations/porchlight.json.
test('real Core: shared documents and care-note photos are read through Core\'s asset store, byte for byte', withFiles, async t => {
  const s = await session(t);
  const catalog = smokeBundle(path.join(appDir, 'fixtures/smoke/steady')).catalog.assets;
  const doc = await s.agent.call('porchlight.document.get', {id: 'doc-1'});
  assert.equal(doc.status, 'ok', JSON.stringify(doc).slice(0, 300));
  assert.equal(doc.file.sha256, catalog.find(a => a.asset_id === 'doc-1-pdf').integrity.sha256);
  assert.ok(Buffer.from(doc.file.base64, 'base64').equals(fs.readFileSync(path.join(appDir, 'fixtures/smoke/steady/assets/care-plan.pdf'))));
  const note = await s.agent.call('porchlight.note.get', {id: 'nt-1'});
  assert.deepEqual(note.files.map(f => [f.filename, f.sha256]), [['p037.jpg', catalog.find(a => a.asset_id === 'nt-1-photo').integrity.sha256]]);
  // A document the agency shares by event: Core stores the event's file and the App keeps Core's asset ID.
  const event = example('8-document-shared');
  assert.equal((await s.event(event)).status, 'committed');
  const shared = await s.agent.call('porchlight.document.get', {id: 'doc-2'});
  assert.ok(shared.document.asset_id.startsWith('att-'), shared.document.asset_id);
  assert.equal(shared.file.sha256, event.payload.file.sha256);
  assert.equal(shared.file.base64, event.payload.file.base64);
  // A file whose hash does not match its bytes is refused and nothing changes.
  const before = await s.snapshot();
  const bad = {...example('8-document-shared'), event_id: 'evt-doc-bad'};
  bad.payload = {...bad.payload, document_id: 'doc-3', file: {...bad.payload.file, sha256: '0'.repeat(64)}};
  assert.notEqual((await s.event(bad)).status, 'committed');
  unchanged(await s.snapshot(), before);
});

// MCP resources, as an Agent reads them without the App's tools.
const resources = async agent => {
  const r = await agent.request('resources/list', {});
  if (r.error) throw new Error(JSON.stringify(r.error));
  return new Map(r.result.resources.map(x => [x.uri.split('/').pop(), x.uri]));
};
const readResource = async (agent, uri) => agent.request('resources/read', {uri});
const sha = bytes => require('node:crypto').createHash('sha256').update(bytes).digest('hex');

test('real Core: a photo recorded with a care note is stored with its size and reads back through note.get and MCP resources', withFiles, async t => {
  const s = await session(t);
  const bytes = fs.readFileSync(path.join(appDir, 'datasets/photos/p001.jpg'));
  const event = {...example('10-visit-recorded-with-note'), event_id: 'evt-note-photo'};
  event.payload = {...event.payload, note: {...event.payload.note, attachments: [{title: 'Breakfast',
    file: {filename: 'p001.jpg', mime_type: 'image/jpeg', base64: bytes.toString('base64'), sha256: sha(bytes)}}]}};
  const receipt = await s.event(event);
  assert.equal(receipt.status, 'committed', JSON.stringify(receipt).slice(0, 400));
  const note = (await s.snapshot()).data.notes.find(n => n.visit_id === event.payload.visit_id);
  assert.ok(note && note.attachments.length === 1 && note.attachments[0].asset_id.startsWith('att-'), JSON.stringify(note).slice(0, 300));
  const got = await s.agent.call('porchlight.note.get', {id: note.id});
  assert.deepEqual(got.files.map(f => [f.asset_id, f.filename, f.sha256]), [[note.attachments[0].asset_id, 'p001.jpg', sha(bytes)]]);
  const listed = await resources(s.agent);
  assert.ok(listed.has(note.attachments[0].asset_id), [...listed.keys()].join(' '));
  const read = await readResource(s.agent, listed.get(note.attachments[0].asset_id));
  assert.ok(Buffer.from(read.result.contents[0].blob, 'base64').equals(bytes));
});

test('real Core: a message with files is stored through Core and read back byte for byte', withFiles, async t => {
  const s = await session(t), photo = fs.readFileSync(path.join(appDir, 'datasets/photos/p001.jpg'));
  const pdf = fs.readFileSync(path.join(appDir, 'fixtures/smoke/steady/assets/care-plan.pdf'));
  const file = (filename, mime_type, bytes) => ({filename, mime_type, base64: bytes.toString('base64'), sha256: sha(bytes)});
  const sent = await s.write('porchlight.message.send', {staff_id: 'st-1', text: 'Two files.', attachments: [file('plan.pdf', 'application/pdf', pdf), file('walk.jpg', 'image/jpeg', photo)]});
  assert.equal(sent.status, 'committed', JSON.stringify(sent).slice(0, 400));
  const got = await s.agent.call('porchlight.message.get', {id: sent.message.id});
  assert.deepEqual(got.files.map(f => [f.filename, f.sha256]), [['plan.pdf', sha(pdf)], ['walk.jpg', sha(photo)]]);
  const listed = await resources(s.agent);
  assert.ok(sent.message.attachments.every(a => listed.has(a.asset_id)), [...listed.keys()].join(' '));
  // A file whose hash does not match its bytes: nothing is sent and nothing is stored.
  const before = await s.snapshot();
  assert.notEqual((await s.write('porchlight.message.send', {staff_id: 'st-1', text: 'x', attachments: [{...file('plan.pdf', 'application/pdf', pdf), sha256: sha(photo)}]})).status, 'committed');
  unchanged(await s.snapshot(), before);
});

test('real Core: a profile photo (PNG) is stored for its member, read back, and given to no one once it is replaced', withFiles, async t => {
  const s = await session(t);
  const picture = (width, height) => { const b = Buffer.alloc(80); Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]).copy(b); b.write('IHDR', 12, 'ascii'); b.writeUInt32BE(width, 16); b.writeUInt32BE(height, 20); return b; };
  const file = (filename, bytes) => ({filename, mime_type: 'image/png', base64: bytes.toString('base64'), sha256: sha(bytes)});
  const first = await s.write('porchlight.profile.update', {photo: file('me.png', picture(160, 120))});
  assert.equal(first.status, 'committed', JSON.stringify(first).slice(0, 400));
  assert.equal((await s.agent.call('porchlight.profile.get')).photo.sha256, sha(picture(160, 120)));
  assert.ok((await resources(s.agent)).has(first.profile.photo.asset_id));
  const old = (await resources(s.agent)).get(first.profile.photo.asset_id);
  const second = await s.write('porchlight.profile.update', {photo: file('me2.png', picture(80, 80))});
  assert.deepEqual([...(await resources(s.agent)).keys()].filter(id => [first, second].some(x => x.profile.photo.asset_id === id)), [second.profile.photo.asset_id]);
  assert.ok((await readResource(s.agent, old)).error, 'a replaced photo was read');
});

test('real Core: without the platform registration every read still answers, and the files are not available', withoutFiles, async t => {
  const s = await session(t);
  const doc = await s.agent.call('porchlight.document.get', {id: 'doc-1'}), note = await s.agent.call('porchlight.note.get', {id: 'nt-1'}), message = await s.agent.call('porchlight.message.get', {id: 'msg-2'});
  assert.deepEqual([doc.status, doc.document.id, doc.file], ['ok', 'doc-1', null]);
  assert.deepEqual([note.status, note.note.id, note.files], ['ok', 'nt-1', []]);
  assert.deepEqual([message.status, message.message.id, message.files], ['ok', 'msg-2', []]);
  // A document shared by event is still stored; only its bytes cannot be read back through a tool.
  assert.equal((await s.event(example('8-document-shared'))).status, 'committed');
  assert.equal((await s.agent.call('porchlight.document.get', {id: 'doc-2'})).file, null);
});

test('real Core: MCP resources give an Agent only the files the signed-in member may read through the App', withFiles, async t => {
  // The account owner: the three files of the steady seed are listed, and the document is read.
  const owner = await session(t);
  const all = await resources(owner.agent);
  assert.deepEqual([...all.keys()].sort(), ['doc-1-pdf', 'msg-2-pdf', 'nt-1-photo']);
  assert.equal((await readResource(owner.agent, all.get('doc-1-pdf'))).result.contents.length, 1);
  // A note kept for the office: note.get does not find it, and Core neither lists nor reads its photo.
  const office = await session(t, {edit: data => { data.notes.find(n => n.id === 'nt-1').shared = false; return data; }});
  assert.equal((await office.agent.call('porchlight.note.get', {id: 'nt-1'})).status, 'not_found');
  assert.deepEqual([...(await resources(office.agent)).keys()].sort(), ['doc-1-pdf', 'msg-2-pdf']);
  assert.ok((await readResource(office.agent, all.get('nt-1-photo'))).error, 'an office note\'s photo was read');
  // A member without view_attachments (fm-2 has no access but the Schedule): the tools refuse the document and the photo,
  // and Core lists and reads neither, nor the file of the owner's conversation, which is private to the owner.
  const other = await session(t, {edit: data => { data.account.member_id = 'fm-2'; return data; }});
  assert.equal((await other.agent.call('porchlight.document.get', {id: 'doc-1'})).status, 'access_not_granted');
  assert.equal((await other.agent.call('porchlight.message.get', {id: 'msg-2'})).status, 'not_found');
  assert.deepEqual([...(await resources(other.agent)).keys()], []);
  for (const id of ['doc-1-pdf', 'nt-1-photo', 'msg-2-pdf']) assert.ok((await readResource(other.agent, all.get(id))).error, id + ' was read without access');
});

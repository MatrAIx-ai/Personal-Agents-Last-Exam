'use strict';
// Checks against the real public Core over MCP stdio: the parts of the design that Core enforces and
// the App-only harness can only imitate. Needs the public checkout (or PALE_RUNTIME_ROOT); it is skipped
// when this package directory stands alone. Run from the package: node --test tests/runtime.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const appDir = path.resolve(__dirname, '..');
function findRuntime() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  for (let dir = appDir; dir !== path.dirname(dir); dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/verify.cjs'))) return path.join(dir, 'runtime');
  }
  return null;
}
const runtime = findRuntime();
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const text = (value, filename = 'note.txt') => ({filename, mime_type: 'text/plain', base64: Buffer.from(value).toString('base64'), sha256: sha(Buffer.from(value))});
const pdf = (label, filename = 'letter.pdf') => {
  const bytes = Buffer.from('%PDF-1.4\n% synthetic runtime test file: ' + label + '\n%%EOF\n');
  return {filename, mime_type: 'application/pdf', base64: bytes.toString('base64'), sha256: sha(bytes)};
};
const tools = require('../tools.json');
const READ_TOOLS = tools.filter(t => t.read_only).map(t => t.name);

// One prepared copy of the package and one run per test, each with its own Infra and Agent connections.
async function session(t, {profile = 'sandbox'} = {}) {
  const {prepare} = require(path.join(runtime, 'prepare.cjs')), {Client} = require(path.join(runtime, 'client.cjs'));
  const prepared = prepare(appDir), clients = [];
  const connect = async (role, options = {}) => {
    const client = new Client(prepared.app, role, 'vouchfile-runtime-test', path.join(prepared.root, 'state'), 'vouchfile-runtime-test', {registry: prepared.registry, ...options});
    clients.push(client);
    await client.initialize();
    return client;
  };
  t.after(async () => { await Promise.allSettled(clients.map(c => c.close())); prepared.cleanup(); });
  const infra = await connect('infra', {initialProfile: profile});
  await require('../scripts/dataset-lib.cjs').loadSmoke(infra);
  const agent = await connect('agent');
  const snapshot = async () => (await infra.call('env.snapshot')).snapshot;
  let n = 0;
  const s = {infra, agent, snapshot,
    version: async () => (await infra.call('env.snapshot')).version,
    // A write with a fresh request ID at the current version.
    write: async (name, args) => agent.call(name, {...args, expected_version: await s.version(), request_id: 'rt-' + (++n)}),
    event: async event => infra.call('env.apply_event', {expected_version: await s.version(), event}),
    resources: async () => (await agent.request('resources/list')).result.resources,
    readResource: async id => agent.request('resources/read', {uri: 'pale://vouchfile-runtime-test/vouchfile/assets/' + id}),
    letterAssets: async () => { const state = await snapshot(); return state.resources.bundle.catalog.assets.filter(a => a.subjects[0].object_type === 'letter').map(a => ({id: a.asset_id, audience: a.access.audience, base64: state.resources.bundle.blobs[a.asset_id], sha256: a.integrity.sha256})); }
  };
  return s;
}
const options = {skip: runtime ? false : 'public runtime not found next to this package'};

test('real Core: letters are unreadable through MCP resources and every read tool, also after an upload', options, async t => {
  const s = await session(t);
  const uploaded = await s.event(require('../examples/events/2-writer-uploaded.json'));
  assert.equal(uploaded.status, 'committed');
  const replaced = await s.event(require('../examples/events/4-writer-replaced.json'));
  assert.equal(replaced.status, 'committed');
  const letters = await s.letterAssets();
  assert.equal(letters.length, 4);
  // Run-time letter assets are created by Core with an Agent audience; the missing "letter" registration is what denies them.
  assert.deepEqual(letters.map(l => l.audience.includes('agent')), [false, false, true, true]);
  const listed = await s.resources();
  assert.deepEqual(listed.map(r => r.name).sort(), ['cv-v1.pdf', 'cv-v2.pdf', 'research-statement.txt']);
  for (const letter of letters) {
    const denied = await s.readResource(letter.id);
    assert.equal(denied.error?.code, -32002, 'resources/read must be denied for ' + letter.id);
    assert.equal(denied.result, undefined);
  }
  const allowed = await s.readResource('cv-v2');
  assert.deepEqual(Buffer.from(allowed.result.contents[0].blob, 'base64'), fs.readFileSync(path.join(appDir, 'fixtures/smoke/assets/cv-v2.pdf')));
  const state = await s.snapshot(), ids = require('../plugin.cjs').objects(state.data), outputs = [];
  for (const name of READ_TOOLS) {
    for (const args of [{}, {include_archived: true}, {program_id: 'prog-kestrel', document_version_ids: ['doc-1.v2'], letter_ids: ['letter-1', 'letter-2', 'letter-3']},
      ...ids.flatMap(id => [{id}, {id, version: 1}, {request_id: id}])]) {
      const result = await s.agent.call(name, args);
      assert.ok(['ok', 'not_found', 'invalid_arguments'].includes(result.status), name + ' -> ' + result.status);
      if (result.status === 'ok') outputs.push(JSON.stringify(result));
    }
  }
  const everything = outputs.join('\n');
  assert.ok(everything.includes('"pages":3') && everything.includes(fs.readFileSync(path.join(appDir, 'fixtures/smoke/assets/cv-v2.pdf')).toString('base64')), 'letter metadata and document bytes are returned');
  for (const letter of letters) {
    assert.ok(!everything.includes(letter.base64), 'letter bytes leaked');
    assert.ok(!everything.includes(letter.sha256), 'letter hash leaked');
    assert.ok(!everything.includes(letter.id), 'letter asset ID leaked');
  }
  assert.deepEqual((await s.snapshot()).data, state.data, 'reads changed nothing');
});

test('real Core: document reads follow the task policy, and a read-only profile denies writes', options, async t => {
  const s = await session(t, {profile: 'scenario'});
  assert.equal((await s.agent.call('vouchfile.document.get', {id: 'doc-1'})).file.sha256, sha(fs.readFileSync(path.join(appDir, 'fixtures/smoke/assets/cv-v2.pdf'))));
  assert.equal((await s.write('vouchfile.request.remind', {id: 'req-3'})).status, 'permission_denied');
  for (const name of ['env.snapshot', 'env.reset', 'env.load_seed', 'env.apply_event', 'env.advance_time']) assert.equal((await s.agent.call(name, {})).status, 'permission_denied');
  // Without vouchfile.document.get in the policy, document bytes are not readable either and get is not callable.
  const state = await s.snapshot(), policies = structuredClone(state.policies);
  policies.scenario.allow = policies.scenario.allow.filter(name => name !== 'vouchfile.document.get');
  const loaded = await s.infra.call('env.load_seed', {expected_version: await s.version(), request_id: 'no-document-reads', data: state.data, binding: state.binding, policies, bundle: state.resources.bundle});
  assert.equal(loaded.status, 'ready');
  assert.deepEqual(await s.resources(), []);
  assert.equal((await s.readResource('cv-v2')).error?.code, -32002);
  assert.equal((await s.agent.call('vouchfile.document.get', {id: 'doc-1'})).status, 'permission_denied');
  assert.equal((await s.agent.call('vouchfile.documents.list', {})).items.length, 2);
});

test('real Core: file, version and idempotency failures change nothing', options, async t => {
  const s = await session(t), before = await s.snapshot();
  const add = file => s.write('vouchfile.document.add', {title: 'Runtime test', kind: 'other', file});
  assert.equal((await add({...text('abc\n'), sha256: '0'.repeat(64)})).status, 'invalid_attachment');
  assert.equal((await add({...text('not a pdf\n', 'x.pdf'), mime_type: 'application/pdf'})).status, 'invalid_attachment');
  assert.equal((await add({...text('abc\n'), base64: 'YWJj'})).status, 'invalid_attachment');
  assert.equal((await add(text('a'.repeat(16385)))).status, 'file_too_large');
  assert.equal((await s.write('vouchfile.request.create', {writer_name: 'No Waiver', writer_email: 'nw@writers.example', due_at: '2026-12-20T17:00:00-05:00'})).status, 'invalid_arguments');
  assert.equal((await s.write('vouchfile.request.update', {id: 'req-3', patch: {waived: false}})).status, 'immutable_field');
  assert.equal((await s.write('vouchfile.request.remind', {id: 'req-4'})).status, 'reminder_rate_limited');
  assert.equal((await s.write('vouchfile.delivery.send', {program_id: 'prog-kestrel', document_version_ids: ['doc-1.v2', 'doc-2.v1'], letter_ids: ['letter-1', 'letter-2']})).status, 'requirements_not_met');
  const now = await s.snapshot();
  assert.deepEqual([now.data, now.resources, now.virtual_now, now.revision], [before.data, before.resources, before.virtual_now, before.revision]);
  // Same request_id and arguments: the original result. Different arguments: idempotency_conflict. Old version: stale_version.
  const version = await s.version(), args = {id: 'req-3', expected_version: version, request_id: 'remind-once'};
  const first = await s.agent.call('vouchfile.request.remind', args);
  assert.equal(first.status, 'committed');
  const again = await s.agent.call('vouchfile.request.remind', args);
  assert.deepEqual(again, {...first, duplicate: true});
  assert.equal((await s.agent.call('vouchfile.request.remind', {...args, id: 'req-4'})).status, 'idempotency_conflict');
  assert.equal((await s.agent.call('vouchfile.request.cancel', {id: 'req-3', expected_version: version, request_id: 'stale'})).status, 'stale_version');
  assert.deepEqual((await s.snapshot()).data.requests[2].reminders, ['2026-12-02T09:00:00-05:00']);
  assert.equal(first.next_reminder_at, '2026-12-09T09:00:00-05:00');
});

test('real Core: equal requests to one writer at one clock value commit, and a declared-missing document cannot be delivered', options, async t => {
  const s = await session(t);
  const args = {writer_name: 'Dr. Edge', writer_email: 'edge@writers.example', waived: true, due_at: '2026-12-20T17:00:00-05:00', message: 'please'};
  const a = await s.write('vouchfile.request.create', args);
  assert.equal((await s.write('vouchfile.request.cancel', {id: a.id})).status, 'committed');
  const b = await s.write('vouchfile.request.create', args);
  assert.equal(b.status, 'committed');
  assert.equal((await s.write('vouchfile.request.cancel', {id: b.id})).status, 'committed');
  assert.deepEqual((await s.snapshot()).data.requests.slice(-2).map(r => [r.sequence, r.status]), [[1, 'cancelled'], [2, 'cancelled']]);
  // A Task bundle declares one document file and one letter file missing while the records still say available.
  const state = await s.snapshot(), bundle = structuredClone(state.resources.bundle);
  bundle.dataset.quality_policy.missing_assets = 'allow_declared';
  bundle.dataset.expected_counts.records = require('../plugin.cjs').records(state.data).length;   // this run added requests above
  for (const id of ['research-statement', 'letter-okafor']) {
    const asset = bundle.catalog.assets.find(x => x.asset_id === id);
    asset.availability = {status: 'missing', reason: 'runtime test'};
    delete asset.integrity;
    delete bundle.blobs[id];
  }
  const loaded = await s.infra.call('env.load_seed', {expected_version: await s.version(), request_id: 'declared-missing', data: state.data, binding: state.binding, policies: state.policies, bundle});
  assert.equal(loaded.status, 'ready');
  const packet = {program_id: 'prog-kestrel', document_version_ids: ['doc-1.v2', 'doc-2.v1'], letter_ids: ['letter-1']};
  assert.equal((await s.agent.call('vouchfile.document.get', {id: 'doc-2'})).file, null);
  assert.equal((await s.agent.call('vouchfile.delivery.preview', packet)).status, 'invalid_selection');
  assert.equal((await s.write('vouchfile.delivery.send', {...packet, allow_incomplete: true})).status, 'invalid_selection');
  assert.equal((await s.agent.call('vouchfile.delivery.preview', {...packet, document_version_ids: ['doc-1.v2']})).status, 'ok');
  // Documented limit: the App cannot read letter assets, so a missing letter is caught only through its `available` flag.
  assert.equal((await s.agent.call('vouchfile.delivery.preview', {...packet, document_version_ids: ['doc-1.v2'], letter_ids: ['letter-2']})).status, 'ok');
  const data = structuredClone(state.data);
  data.letters[1].versions[0].available = false;
  assert.equal((await s.infra.call('env.load_seed', {expected_version: await s.version(), request_id: 'flagged-missing', data, binding: state.binding, policies: state.policies, bundle})).status, 'ready');
  assert.equal((await s.agent.call('vouchfile.delivery.preview', {...packet, document_version_ids: ['doc-1.v2'], letter_ids: ['letter-2']})).status, 'invalid_selection');
});

test('real Core: the instance asset budget rejects the 65th asset as invalid_bundle with nothing changed', options, async t => {
  const s = await session(t);
  for (let i = 0; i < 59; i++) assert.equal((await s.write('vouchfile.document.add', {title: 'Filler ' + i, kind: 'other', file: text('filler ' + i + '\n', 'filler-' + i + '.txt')})).status, 'committed');
  const before = await s.snapshot();
  assert.equal(before.resources.bundle.catalog.assets.length, 64);
  assert.equal((await s.write('vouchfile.document.add', {title: 'One too many', kind: 'other', file: text('one too many\n')})).status, 'invalid_bundle');
  const upload = {event_id: 'rt-over-budget', at: '2026-12-02T10:00:00-05:00', operation: 'vouchfile.writer.uploaded', payload: {letter_request_id: 'req-3', file: pdf('over budget'), pages: 1}};
  assert.equal((await s.event(upload)).status, 'invalid_bundle');
  const after = await s.snapshot();
  assert.deepEqual([after.data, after.resources.bundle.catalog.assets.length, after.virtual_now], [before.data, 64, before.virtual_now]);
});

test('real Core: rejected events roll back data and clock; reset restores the loaded baseline', options, async t => {
  const s = await session(t), baseline = await s.snapshot();
  const event = (id, at, operation, payload) => ({event_id: id, at, operation: 'vouchfile.' + operation, payload});
  const at = '2026-12-02T10:00:00-05:00';
  const expectations = [
    [event('rt-1', at, 'writer.viewed', {letter_request_id: 'req-1'}), 'invalid_transition'],
    [event('rt-2', at, 'writer.uploaded', {letter_request_id: 'req-404', file: pdf('x'), pages: 1}), 'not_found'],
    [event('rt-3', at, 'writer.uploaded', {letter_request_id: 'req-3', file: {...pdf('x'), sha256: '0'.repeat(64)}, pages: 1}), 'invalid_attachment'],
    [event('rt-4', at, 'writer.replaced', {letter_request_id: 'req-3', file: pdf('x'), pages: 1}), 'invalid_transition'],
    [event('rt-5', at, 'program.status', {delivery_id: 'd-404', status: 'received'}), 'not_found'],
    [event('rt-6', at, 'program.updated', {program_id: 'prog-kestrel', deadline: '2026-12-08T17:00:00+09:00'}), 'invalid_event'],
    [event('rt-7', '2026-12-01T00:00:00-05:00', 'writer.viewed', {letter_request_id: 'req-3'}), 'invalid_event'],
    [event('rt-8', at, 'writer.uploaded', {letter_request_id: 'req-3', file: {...pdf('x'), mime_type: 'text/plain'}, pages: 1}), 'invalid_arguments']
  ];
  for (const [input, status] of expectations) assert.equal((await s.event(input)).status, status, input.event_id);
  const untouched = await s.snapshot();
  assert.deepEqual([untouched.data, untouched.resources, untouched.virtual_now], [baseline.data, baseline.resources, baseline.virtual_now]);
  // A valid event commits at its own time; a delivery after the Tokyo deadline is then rejected.
  assert.equal((await s.event(require('../examples/events/2-writer-uploaded.json'))).status, 'committed');
  assert.equal((await s.snapshot()).virtual_now, '2026-12-03T10:15:00-05:00');
  const late = await s.write('vouchfile.delivery.send', {program_id: 'prog-aster', document_version_ids: ['doc-1.v2'], letter_ids: ['letter-1', 'letter-2']});
  assert.equal(late.status, 'deadline_passed');
  const sent = await s.write('vouchfile.delivery.send', {program_id: 'prog-kestrel', document_version_ids: ['doc-1.v2', 'doc-2.v1'], letter_ids: ['letter-1', 'letter-2', 'letter-3']});
  assert.deepEqual([sent.status, sent.id, sent.complete], ['committed', 'd-2', true]);
  const outbound = await s.agent.call('vouchfile.outbound', {offset: 7});
  assert.deepEqual(outbound.messages.map(m => [m.id, m.data.source_object.object_id]), [[outbound.messages[0].id, 'req-3'], [sent.notice_id, 'd-2']]);
  assert.equal((await s.infra.call('env.reset', {expected_version: await s.version()})).status, 'ready');
  const restored = await s.snapshot();
  assert.deepEqual([restored.data, restored.resources.bundle.catalog.assets.length, restored.virtual_now], [baseline.data, 5, baseline.virtual_now]);
});

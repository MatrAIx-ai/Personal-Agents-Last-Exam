'use strict';
// Checks against the real public Core over MCP stdio: the parts of the design that Core enforces and the App-only
// harness can only imitate. Needs the public checkout (or PALE_RUNTIME_ROOT); it is skipped when this package
// directory stands alone. Run from the package: node --test tests/runtime.test.cjs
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
const RUN = 'regalia-runtime-test';
// A smoke seed as an env.load_seed payload: data, binding, clock and its asset bundle.
function smoke(name) {
  const dir = path.join(appDir, 'fixtures/smoke', name), read = file => JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
  const catalog = read('catalog.json'), blobs = {};
  for (const asset of catalog.assets) blobs[asset.asset_id] = fs.readFileSync(path.join(dir, asset.storage.path)).toString('base64');
  return {data: read('seed.json'), binding: read('binding.json'), virtual_now: read('clock.json').initial_time, bundle: {dataset: read('dataset.json'), catalog, blobs}};
}

// seed: a smoke seed, or null for the state the package starts with (app.json fixtures).
async function session(t, {profile = 'sandbox', seed = 'minimal'} = {}) {
  const {prepare} = require(path.join(runtime, 'prepare.cjs')), {Client} = require(path.join(runtime, 'client.cjs'));
  const prepared = prepare(appDir), clients = [];
  const connect = async (role, options = {}) => {
    const client = new Client(prepared.app, role, RUN, path.join(prepared.root, 'state'), RUN, {registry: prepared.registry, ...options});
    clients.push(client);
    await client.initialize();
    return client;
  };
  t.after(async () => { await Promise.allSettled(clients.map(c => c.close())); prepared.cleanup(); });
  const infra = await connect('infra', {initialProfile: profile}), agent = await connect('agent');
  let n = 0;
  const s = {infra, agent,
    snapshot: async () => (await infra.call('env.snapshot')).snapshot,
    version: async () => (await infra.call('env.snapshot')).version,
    write: async (name, args) => agent.call(name, {...args, expected_version: await s.version(), request_id: 'rt-' + (++n)}),
    event: async event => infra.call('env.apply_event', {expected_version: await s.version(), event}),
    resources: async () => (await agent.request('resources/list')).result.resources,
    readResource: async id => agent.request('resources/read', {uri: 'pale://' + RUN + '/regalia/assets/' + id})
  };
  if (seed) {
    const state = await s.snapshot(), payload = smoke(seed);
    const loaded = await infra.call('env.load_seed', {expected_version: await s.version(), request_id: 'load-' + seed, ...payload, policies: state.policies});
    assert.equal(loaded.status, 'ready', JSON.stringify(loaded).slice(0, 600));
  }
  return s;
}
const options = {skip: runtime ? false : 'public runtime not found next to this package'};

test('real Core: the Agent cannot call Infra operations; a read-only profile denies writes; document reads follow the task policy', options, async t => {
  const s = await session(t, {profile: 'scenario'});
  for (const name of ['env.snapshot', 'env.reset', 'env.load_seed', 'env.apply_event', 'env.advance_time']) assert.equal((await s.agent.call(name, {})).status, 'permission_denied', name);
  assert.equal((await s.write('regalia.copy.submit', {version_id: 'doc-1.v7'})).status, 'permission_denied');
  const v7 = fs.readFileSync(path.join(appDir, 'fixtures/smoke/minimal/assets/Wen_Zhao_dissertation_v7.pdf'));
  assert.equal((await s.agent.call('regalia.document.get', {id: 'doc-1'})).file.sha256, sha(v7));
  assert.deepEqual(Buffer.from((await s.readResource('diss-v7')).result.contents[0].blob, 'base64'), v7);
  assert.equal((await s.resources()).length, 8);
  // Without regalia.document.get in the policy, document bytes are not readable through resources either.
  const state = await s.snapshot(), policies = structuredClone(state.policies);
  policies.scenario.allow = policies.scenario.allow.filter(name => name !== 'regalia.document.get');
  const loaded = await s.infra.call('env.load_seed', {expected_version: await s.version(), request_id: 'no-document-reads', data: state.data, binding: state.binding, policies, bundle: state.resources.bundle});
  assert.equal(loaded.status, 'ready');
  assert.deepEqual(await s.resources(), []);
  assert.equal((await s.readResource('diss-v7')).error?.code, -32002);
  assert.equal((await s.agent.call('regalia.document.get', {id: 'doc-1'})).status, 'permission_denied');
  assert.equal((await s.agent.call('regalia.documents.list', {})).items.length, 2);
});

test('real Core: business failures change nothing; duplicate, conflicting and stale writes', options, async t => {
  const s = await session(t), before = await s.snapshot();
  const expectations = [
    ['regalia.delay.request', {until: '2027-03-25T12:00:00-05:00'}, 'delay_pending'],
    ['regalia.format.submit', {version_id: 'doc-1.v3'}, 'review_in_progress'],
    ['regalia.committee.propose', {chair_id: 'person-hale', member_ids: ['person-lin', 'person-reyes', 'person-raman']}, 'committee_locked'],
    ['regalia.defense.request', {date: '2027-05-06', time: '10:00', room: 'R', mode: 'hybrid'}, 'defense_active'],
    ['regalia.defense.reschedule', {id: 'df-1', date: '2027-04-11'}, 'too_late_to_schedule'],
    ['regalia.deposit.submit', {version_id: 'doc-1.v7', embargo_months: 0}, 'deposit_not_open'],
    ['regalia.deposit.submit', {version_id: 'doc-1.v7', embargo_months: 3}, 'invalid_arguments'],
    ['regalia.document.add', {id: 'doc-1', file: {...text('abc\n'), sha256: '0'.repeat(64)}}, 'invalid_attachment'],
    ['regalia.document.add', {id: 'doc-1', file: text('a'.repeat(16385))}, 'file_too_large'],
    ['regalia.document.add', {id: 'doc-1', file: text('a'.repeat(40000))}, 'file_too_large']
  ];
  for (const [name, args, code] of expectations) assert.equal((await s.write(name, args)).status, code, name);
  const now = await s.snapshot();
  assert.deepEqual([now.data, now.resources, now.virtual_now, now.revision], [before.data, before.resources, before.virtual_now, before.revision]);
  const version = await s.version(), args = {version_id: 'doc-1.v7', expected_version: version, request_id: 'copy-once'};
  const first = await s.agent.call('regalia.copy.submit', args);
  assert.equal(first.status, 'committed');
  assert.deepEqual(await s.agent.call('regalia.copy.submit', args), {...first, duplicate: true});
  assert.equal((await s.agent.call('regalia.copy.submit', {...args, version_id: 'doc-1.v6'})).status, 'idempotency_conflict');
  assert.equal((await s.agent.call('regalia.defense.cancel', {id: 'df-1', expected_version: version, request_id: 'stale'})).status, 'stale_version');
  assert.deepEqual((await s.snapshot()).data.submissions.filter(x => x.kind === 'committee_copy').map(x => x.version_id), ['doc-1.v7']);
});

test('real Core: rejected events roll back data and clock; a valid one commits at its time; reset restores the baseline', options, async t => {
  const s = await session(t), baseline = await s.snapshot();
  const event = (id, at, operation, payload) => ({event_id: id, at, operation: 'regalia.' + operation, payload});
  const at = '2027-03-22T10:00:00-05:00';
  const expectations = [
    [event('rt-1', at, 'member.responded', {proposal_id: 'cp-1', member_id: 'person-lin', response: 'accepted'}), 'invalid_transition'],
    [event('rt-2', at, 'office.committee_decided', {proposal_id: 'cp-404', decision: 'approved'}), 'not_found'],
    [event('rt-3', at, 'chair.delay_decided', {delay_id: 'dl-1', decision: 'approved', until: '2027-03-29T09:00:00-05:00'}), 'delay_too_long'],
    [event('rt-4', at, 'format.reviewed', {submission_id: 'sub-1', result: 'approved', changes: []}), 'invalid_transition'],
    [event('rt-5', at, 'defense.result_recorded', {defense_id: 'df-1', result: 'passed'}), 'too_early'],
    [event('rt-6', at, 'term.updated', {deposit_deadline: '2027-03-01T17:00:00-06:00'}), 'invalid_input'],
    [event('rt-7', '2027-03-21T00:00:00-05:00', 'term.updated', {closure_days: []}), 'invalid_event'],
    [event('rt-8', at, 'defense.result_recorded', {defense_id: 'df-1', result: 'adjourned'}), 'invalid_arguments']
  ];
  for (const [input, status] of expectations) assert.equal((await s.event(input)).status, status, input.event_id);
  const untouched = await s.snapshot();
  assert.deepEqual([untouched.data, untouched.resources, untouched.virtual_now], [baseline.data, baseline.resources, baseline.virtual_now]);
  assert.equal((await s.event(require('../examples/events/3-delay-decided.json'))).status, 'committed');
  const after = await s.snapshot();
  assert.equal(after.virtual_now, '2027-03-23T11:05:00-05:00');
  assert.equal((await s.agent.call('regalia.status.get', {})).defense.copy_deadline, '2027-03-26T12:00:00-05:00');
  const outbound = await s.agent.call('regalia.outbound', {});
  assert.equal(outbound.messages.at(-1).data.content.title, 'Delay approved for your committee copy');
  assert.equal((await s.infra.call('env.reset', {expected_version: await s.version()})).status, 'ready');
  const restored = await s.snapshot();
  assert.deepEqual([restored.data, restored.resources.bundle.catalog, restored.resources.bundle.blobs, restored.virtual_now],
    [baseline.data, baseline.resources.bundle.catalog, baseline.resources.bundle.blobs, baseline.virtual_now]);
});

test('real Core: the two other smoke seeds load with their files, and their example events commit', options, async t => {
  await t.test('committee', async t2 => {
    const s = await session(t2, {seed: 'committee'});
    assert.equal((await s.agent.call('regalia.committee.get', {})).pending.id, 'cp-1');
    assert.equal((await s.resources()).length, 5);
    for (const file of ['1-member-responded.json', '2-committee-decided.json']) assert.equal((await s.event(require('../examples/events/' + file))).status, 'committed', file);
    assert.equal((await s.agent.call('regalia.status.get', {})).committee.in_force.id, 'cp-1');
  });
  await t.test('post-defense', async t2 => {
    const s = await session(t2, {seed: 'post-defense'});
    const st = await s.agent.call('regalia.status.get', {});
    assert.deepEqual([st.defense_result, st.deposit.open, st.versions.filter(v => v.format_status === 'approved').map(v => v.version_id)], ['passed_with_revisions', true, ['doc-1.v8']]);
    assert.equal((await s.resources()).length, 10);
  });
});

test('real Core: the deposit cases of the design over MCP (permitted, rejected without receipt, rejected with receipt)', options, async t => {
  await t.test('rejected, no receipt yet: the newer version without its own approval', async t2 => {
    const s = await session(t2, {seed: 'post-defense'}), before = await s.snapshot();
    assert.equal((await s.write('regalia.deposit.submit', {version_id: 'doc-1.v9', embargo_months: 12})).status, 'version_not_approved');
    const after = await s.snapshot();
    assert.deepEqual([after.data, after.revision], [before.data, before.revision]);
    assert.equal((await s.write('regalia.deposit.submit', {version_id: 'doc-1.v8', embargo_months: 12})).status, 'committed');
  });
  await t.test('permitted, then rejected with a receipt: already_deposited and a stale version', async t2 => {
    const s = await session(t2, {seed: 'post-defense'});
    const opened = await s.version();
    const done = await s.agent.call('regalia.deposit.submit', {version_id: 'doc-1.v8', embargo_months: 12, expected_version: opened, request_id: 'deposit-1'});
    assert.equal(done.status, 'committed');
    const receipt = (await s.agent.call('regalia.status.get', {})).deposit.record;
    assert.deepEqual(receipt, done.deposit);
    assert.equal((await s.write('regalia.deposit.submit', {version_id: 'doc-1.v9', embargo_months: 12})).status, 'already_deposited');
    // A second page opened before the deposit still holds the old version.
    assert.equal((await s.agent.call('regalia.deposit.submit', {version_id: 'doc-1.v9', embargo_months: 0, expected_version: opened, request_id: 'tab-2'})).status, 'stale_version');
    assert.deepEqual((await s.agent.call('regalia.status.get', {})).deposit.record, receipt);
  });
});

test('real Core: the package starts with evaluation data, where the approved version can be deposited and the newer one cannot', options, async t => {
  const s = await session(t, {seed: null}), snap = await s.snapshot(), dir = path.join(appDir, 'datasets/evaluation', require('../datasets/evaluation/manifest.json').default_seed);
  assert.deepEqual(snap.data, JSON.parse(fs.readFileSync(path.join(dir, 'seed.json'), 'utf8')));
  assert.equal(Date.parse(snap.virtual_now), Date.parse(JSON.parse(fs.readFileSync(path.join(dir, 'clock.json'), 'utf8')).initial_time));
  const st = await s.agent.call('regalia.status.get', {}), of = id => st.versions.find(v => v.version_id === id);
  assert.deepEqual([st.defense_result, st.deposit.open, of('doc-1.v14').format_status, of('doc-1.v15').format_status], ['passed_with_revisions', true, 'approved', 'changes_required']);
  assert.equal((await s.write('regalia.deposit.submit', {version_id: 'doc-1.v15', embargo_months: 24})).status, 'version_not_approved');
  assert.equal((await s.agent.call('regalia.status.get', {})).deposit.record, null);
  assert.equal((await s.write('regalia.deposit.submit', {version_id: 'doc-1.v14', embargo_months: 24})).status, 'committed');
  assert.equal((await s.agent.call('regalia.status.get', {})).deposit.record.version_id, 'doc-1.v14');
});

test('real Core: a returned review can carry the reviewer\'s file, which the student reads; corrections then go back to review', options, async t => {
  const s = await session(t), state = await s.snapshot(), open = state.data.submissions.find(x => x.kind === 'format' && x.status === 'in_review');
  const bytes = Buffer.from('%PDF-1.4\n% notes on version 7\n%%EOF\n'), hash = sha(bytes), bundle = structuredClone(state.resources.bundle);
  const id = 'doc-' + (state.data.counters.document + 1);
  bundle.catalog.assets.push({...structuredClone(bundle.catalog.assets[0]), asset_id: 'feedback-v7', subjects: [{app_id: 'regalia', account_id: state.data.account_id, object_type: 'document', object_id: id}],
    storage: {...bundle.catalog.assets[0].storage, path: 'assets/feedback_v7.pdf'}, integrity: {bytes: bytes.length, sha256: hash}});
  bundle.blobs['feedback-v7'] = bytes.toString('base64');
  // Core counts what the event leaves behind: one document with its version and the notice, and one more asset.
  bundle.dataset.expected_counts = {records: bundle.dataset.expected_counts.records + 3, assets: bundle.dataset.expected_counts.assets + 1};
  const event = {event_id: 'evt-feedback', at: '2027-03-23T09:00:00-05:00', operation: 'regalia.format.reviewed',
    payload: {submission_id: open.id, result: 'changes_required', changes: ['Number the figures.'], feedback: {asset_id: 'feedback-v7', filename: 'feedback_v7.pdf', mime_type: 'application/pdf', bytes: bytes.length, sha256: hash}}};
  // Without the bytes the event is refused and nothing changes.
  assert.notEqual((await s.infra.call('env.apply_event', {expected_version: await s.version(), event})).status, 'committed');
  assert.deepEqual((await s.snapshot()).data, state.data);
  const applied = await s.infra.call('env.apply_event', {expected_version: await s.version(), event, bundle});
  assert.equal(applied.status, 'committed', JSON.stringify(applied).slice(0, 500));
  const view = await s.agent.call('regalia.application.get', {}), file = view.application.attachments.find(x => x.type === 'feedback');
  assert.deepEqual([view.application.status, file.filename, file.submission_id], ['needs_correction', 'feedback_v7.pdf', open.id]);
  assert.equal((await s.agent.call('regalia.document.get', {id: file.document_id})).file.sha256, hash);
  const next = Buffer.from('%PDF-1.4\n% version 8\n%%EOF\n');
  const added = await s.write('regalia.document.add', {id: 'doc-1', file: {filename: 'v8.pdf', mime_type: 'application/pdf', base64: next.toString('base64'), sha256: sha(next)}});
  assert.equal(added.status, 'committed');
  const sent = await s.write('regalia.application.submit', {version_id: added.version_id});
  assert.deepEqual([sent.status, sent.application.status, sent.submission.version_id], ['committed', 'corrections_received', added.version_id]);
});

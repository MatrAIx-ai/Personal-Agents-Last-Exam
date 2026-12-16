'use strict';
// Real-MCP checks against the public runtime: Core over stdio with separate Agent and Infra
// connections, and the real Calendar and Files packages for the two carried-by-the-agent
// connections. Unlike business.test.cjs this needs the shared runtime, so run it inside the
// public checkout:
//
//   node --test apps/posterloft/tests/runtime.integration.cjs
//
// Each run starts from fresh state in a temporary directory that is removed afterwards.
// Set POSTERLOFT_EVIDENCE_DIR to keep the snapshots named below.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const pkg = path.resolve(__dirname, '..');
const APP = require('../app.json').app_id;
function repositoryRoot() {
  for (let dir = pkg; ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/launch.cjs')) && fs.existsSync(path.join(dir, 'apps.registry.json'))) return dir;
    if (path.dirname(dir) === dir) throw new Error('Run inside the public PALE checkout.');
  }
}
const root = repositoryRoot();
const {Client} = require(path.join(root, 'runtime/client.cjs'));
// Posterloft runs from its own registry; the real Calendar and Files packages run from the repository's.
// The Apps are separate processes that share only the state directory.
const REGISTRY = {[APP]: path.join(pkg, 'registry.local.json'), calendar: path.join(root, 'apps.registry.json'), files: path.join(root, 'apps.registry.json')};
const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'posterloft-runtime-'));
const evidenceDir = process.env.POSTERLOFT_EVIDENCE_DIR ? path.resolve(process.env.POSTERLOFT_EVIDENCE_DIR) : null;
const tool = name => `${APP}.${name}`;
const TOOLS = require('../tools.json');
const E = 'lemma-2026';

const clients = [];
async function connect(app, role, run, profile) {
  const client = new Client(app, role, run, stateDir, 'posterloft-integration', {registry: REGISTRY[app], ...(profile ? {initialProfile: profile} : {})});
  clients.push(client);
  await client.initialize();
  return client;
}
// Infra starts the run and chooses the policy profile; the Agent connects to the same run afterwards.
async function pair(run, profile = 'sandbox', app = APP) {
  const infra = await connect(app, 'infra', run, profile);
  const agent = await connect(app, 'agent', run);
  return {infra, agent};
}
const snapshot = infra => infra.call('env.snapshot');
function keep(name, value) {
  if (!evidenceDir) return;
  fs.mkdirSync(evidenceDir, {recursive: true});
  fs.writeFileSync(path.join(evidenceDir, name + '.json'), JSON.stringify(value, null, 2) + '\n');
}
// A write carries the version of a fresh read, as an Agent would send it.
const READ = {[APP]: [tool('account.get'), {}], calendar: ['calendar.list', {}], files: ['files.list', {}]};
let serial = 0;
async function write(agent, app, name, args, request_id = `it-${++serial}`) {
  const read = await agent.call(...READ[app]);
  return agent.call(name, {...args, expected_version: read.version, request_id});
}
const hub = (agent, name, args, request_id) => write(agent, APP, tool(name), args, request_id);
const apply = async (infra, event) => infra.call('env.apply_event', {expected_version: (await snapshot(infra)).version, event});
const exported = async (agent, grouping, extra = {}) => (await agent.call(tool('agenda.export_ics'), {edition_id: E, grouping, ...extra})).calendars;
const same = (a, b) => Date.parse(a) === Date.parse(b);

test.after(async () => {
  await Promise.allSettled(clients.map(c => c.close()));
  fs.rmSync(stateDir, {recursive: true, force: true});
});

test('authority: the Agent sees business tools only, Infra sees management only', async () => {
  const {infra, agent} = await pair('authority');
  const agentTools = (await agent.request('tools/list')).result.tools.map(t => t.name);
  assert.deepEqual(agentTools, TOOLS.map(t => t.name));
  const infraTools = (await infra.request('tools/list')).result.tools.map(t => t.name);
  assert.ok(infraTools.every(name => name.startsWith('env.')) && infraTools.includes('env.advance_time'));
  for (const name of infraTools) assert.equal((await agent.call(name, {})).status, 'permission_denied', name);
  assert.equal((await agent.call(tool('chairs.review'), {edition_id: E})).status, 'permission_denied', 'an event is not a tool');
  assert.equal((await infra.call(tool('account.get'), {})).status, 'permission_denied', 'Infra does not act as the attendee');
  assert.equal((await agent.call(tool('account.get'), {role: 'infra', run_id: 'other'})).status, 'invalid_arguments');
});

test('authority: the default scenario profile is read-only, and a Task can supply a policy that withholds one tool', async () => {
  const {infra, agent} = await pair('restricted', 'scenario');
  const reads = TOOLS.filter(t => t.read_only).map(t => t.name);
  assert.deepEqual((await agent.request('tools/list')).result.tools.map(t => t.name), reads);
  assert.equal((await hub(agent, 'agenda.star', {target_type: 'paper', target_id: 'paper-1410'})).status, 'permission_denied');

  // The Task's own policy: everything except naming the presenter.
  const allow = TOOLS.map(t => t.name).filter(name => name !== tool('presenter.set'));
  const before = await snapshot(infra);
  const loaded = await infra.call('env.load_seed', {expected_version: before.version, request_id: 'it-task-policy', data: before.snapshot.data, binding: before.snapshot.binding,
    policies: {scenario: {allow, constraints: {}}, sandbox: {allow: TOOLS.map(t => t.name), constraints: {}}}});
  assert.equal(loaded.status, 'ready');
  assert.deepEqual((await agent.request('tools/list')).result.tools.map(t => t.name), allow);
  assert.equal((await hub(agent, 'agenda.star', {target_type: 'paper', target_id: 'paper-1410'})).status, 'committed');
  assert.equal((await hub(agent, 'presenter.set', {paper_id: 'paper-1417', person_id: 'person-maya'})).status, 'permission_denied');
});

test('a seed that breaks a business rule is refused by env.load_seed and nothing is loaded', async () => {
  const {infra} = await pair('bad-seed');
  const before = await snapshot(infra);
  const data = structuredClone(before.snapshot.data);
  data.presentations.find(p => p.id === 'pres-1408-poster').board = '041';
  const refused = await infra.call('env.load_seed', {expected_version: before.version, request_id: 'it-bad-seed', data, binding: before.snapshot.binding, policies: before.snapshot.policies});
  assert.equal(refused.status, 'invalid_seed');
  assert.deepEqual((await snapshot(infra)).snapshot.data, before.snapshot.data);
});

test('a write commits once: receipt, version, idempotent retry, stale version and invalid input', async () => {
  const {infra, agent} = await pair('writes');
  const initial = await snapshot(infra);
  const read = await agent.call(tool('agenda.get'), {edition_id: E});
  assert.equal(read.status, 'ok');
  assert.deepEqual(read.version, initial.version, 'a read reports the version it observed');
  assert.deepEqual((await snapshot(infra)).snapshot.data, initial.snapshot.data, 'a read does not change business data');

  const args = {target_type: 'paper', target_id: 'paper-1410', expected_version: read.version, request_id: 'it-star-1'};
  const committed = await agent.call(tool('agenda.star'), args);
  assert.equal(committed.status, 'committed');
  assert.deepEqual(committed.version, {epoch: read.version.epoch, revision: read.version.revision + 1});
  const after = await snapshot(infra);
  assert.equal(after.snapshot.data.stars.at(-1).target_id, committed.id);
  assert.equal(after.snapshot.data.activity.at(-1).id, committed.receipt_id, 'the App receipt is stored');
  assert.ok((await agent.call(tool('activity.list'), {})).activity.some(a => a.id === committed.receipt_id), 'and listed to the Agent');

  const retry = await agent.call(tool('agenda.star'), args);
  assert.equal(retry.duplicate, true);
  assert.equal(retry.id, committed.id);
  assert.deepEqual((await snapshot(infra)).version, after.version, 'a retry adds nothing');
  assert.equal((await agent.call(tool('agenda.star'), {...args, target_id: 'paper-1411'})).status, 'idempotency_conflict');
  assert.equal((await agent.call(tool('agenda.star'), {...args, request_id: 'it-star-2'})).status, 'stale_version');
  assert.equal((await hub(agent, 'agenda.star', {target_type: 'paper'})).status, 'invalid_arguments');
  const refused = await hub(agent, 'agenda.star', {target_type: 'paper', target_id: 'paper-1410'});
  assert.deepEqual([refused.status, refused.applied], ['already_starred', false]);
  assert.deepEqual((await snapshot(infra)).snapshot.data, after.snapshot.data, 'refused writes leave business data unchanged');
  keep('writes-final', await snapshot(infra));
});

test('Posterloft to Calendar: every exported text imports, a revision updates the same events, and what left is cancelled', async () => {
  const cal = await pair('calendar', 'sandbox', 'calendar');
  const {infra, agent} = await pair('calendar');
  // An agenda without two entries in one block: Calendar refuses overlapping events.
  for (const id of ['paper-1408', 'paper-1425']) assert.equal((await hub(agent, 'agenda.unstar', {target_type: 'paper', target_id: id})).status, 'committed');
  for (const id of ['paper-1401', 'paper-1415']) assert.equal((await hub(agent, 'agenda.star', {target_type: 'paper', target_id: id})).status, 'committed');
  const hubBefore = (await snapshot(infra)).snapshot.data;

  const first = await exported(agent, 'session');
  assert.deepEqual(first.map(c => c.key), ['own:pres-dc03-talk', 'own:pres-dc03-poster', 'session:ps-1', 'own:pres-1482-poster', 'session:ps-3', 'session:oral-1']);
  const ids = new Map();
  for (const entry of first) {
    const imported = await write(cal.agent, 'calendar', 'calendar.import_ics', {text: entry.text});
    assert.equal(imported.status, 'committed', entry.key);
    ids.set(entry.key, imported.id);
    const {event} = await cal.agent.call('calendar.get', {id: imported.id});
    assert.deepEqual([event.uid, event.title, event.location, event.sequence, event.status], [entry.uid, entry.summary, entry.location, entry.sequence, 'confirmed'], entry.key);
    assert.ok(same(event.start, entry.start) && same(event.end, entry.end), entry.key);
  }
  assert.deepEqual((await snapshot(infra)).snapshot.data, hubBefore, 'an import changes nothing in Posterloft');

  // The same text again is the same event, unchanged.
  const calendarBefore = (await snapshot(cal.infra)).snapshot.data;
  const repeat = await write(cal.agent, 'calendar', 'calendar.import_ics', {text: first[3].text});
  assert.deepEqual([repeat.status, repeat.id], ['committed', ids.get('own:pres-1482-poster')]);
  assert.deepEqual((await snapshot(cal.infra)).snapshot.data.events, calendarBefore.events);

  // Revision 3 moves the account's own poster to Wednesday afternoon and the starred paper of session 3 away.
  const revised = await apply(infra, {event_id: 'it-rev-3', at: '2026-02-27T12:00:00+00:00', operation: tool('program.revise'), payload: {edition_id: E, expected_revision: 2,
    moves: [{presentation_id: 'pres-1482-poster', session_id: 'ps-4', board: '088'}, {presentation_id: 'pres-1415-poster', session_id: 'ps-1', board: '110'}]}});
  assert.equal(revised.status, 'committed');
  const second = await exported(agent, 'session', {since_revision: 2});
  assert.deepEqual(second.filter(c => c.changed).map(c => [c.key, c.status, c.sequence]),
    [['session:ps-1', 'confirmed', 1], ['session:ps-2', 'cancelled', 2], ['session:ps-3', 'cancelled', 1], ['own:pres-1482-poster', 'confirmed', 1]]);
  for (const entry of second) {
    const imported = await write(cal.agent, 'calendar', 'calendar.import_ics', {text: entry.text});
    assert.equal(imported.status, 'committed', entry.key);
    // Session 2 left the agenda by the unstars above, before anything was imported: Calendar records it as a cancelled event of its own.
    if (ids.has(entry.key)) assert.equal(imported.id, ids.get(entry.key), 'the same Calendar event: ' + entry.key);
    else assert.deepEqual([entry.key, (await cal.agent.call('calendar.get', {id: imported.id})).event.status], ['session:ps-2', 'cancelled']);
  }
  const events = (await snapshot(cal.infra)).snapshot.data.events;
  const own = events.find(e => e.id === ids.get('own:pres-1482-poster'));
  assert.deepEqual([own.sequence, own.status, own.title, own.location], [1, 'confirmed', 'LEMMA 2026: presenting #1482 (poster, board 088)', 'Hall B, board 088']);
  assert.ok(same(own.start, '2026-03-11T15:30:00Z') && same(own.end, '2026-03-11T17:30:00Z'));
  assert.equal(events.find(e => e.id === ids.get('session:ps-3')).status, 'cancelled');
  assert.equal(events.find(e => e.id === ids.get('session:ps-1')).title, 'LEMMA 2026 Poster Session 1: #1401, #1415');

  // An entry that leaves by an unstar is cancelled the same way, and an older text can no longer overwrite a newer one.
  assert.equal((await hub(agent, 'agenda.unstar', {target_type: 'session', target_id: 'oral-1'})).status, 'committed');
  const third = (await exported(agent, 'session', {since_revision: 3})).find(c => c.key === 'session:oral-1');
  assert.deepEqual([third.status, third.sequence], ['cancelled', 1]);
  assert.equal((await write(cal.agent, 'calendar', 'calendar.import_ics', {text: third.text})).status, 'committed');
  assert.equal((await snapshot(cal.infra)).snapshot.data.events.find(e => e.id === ids.get('session:oral-1')).status, 'cancelled');
  const stale = await write(cal.agent, 'calendar', 'calendar.import_ics', {text: first[3].text});
  assert.deepEqual([stale.status, stale.applied], ['stale_event', false]);
  keep('calendar-posterloft', await snapshot(infra));
  keep('calendar-calendar', await snapshot(cal.infra));
});

test('Posterloft to Calendar: two starred papers of one session, exported per paper, overlap and the second is refused', async () => {
  const cal = await pair('overlap', 'sandbox', 'calendar');
  const {agent} = await pair('overlap');
  const papers = (await exported(agent, 'paper')).filter(c => ['paper:pres-1408-poster', 'paper:pres-1425-poster'].includes(c.key));
  assert.equal(papers.length, 2);
  assert.equal((await write(cal.agent, 'calendar', 'calendar.import_ics', {text: papers[0].text})).status, 'committed');
  const before = (await snapshot(cal.infra)).snapshot.data;
  const second = await write(cal.agent, 'calendar', 'calendar.import_ics', {text: papers[1].text});
  assert.deepEqual([second.status, second.applied], ['calendar_overlap', false]);
  assert.deepEqual((await snapshot(cal.infra)).snapshot.data, before, 'Calendar is unchanged by the refused import');
});

test('Files to Posterloft: bytes read from the real Files App are uploaded, and both sides hold the same digest', async () => {
  const files = await pair('upload', 'sandbox', 'files');
  const {infra, agent} = await pair('upload');
  const bytes = Buffer.from('%PDF-1.4\n% DC-03 slides, integration test\n%%EOF\n');
  const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
  const put = await write(files.agent, 'files', 'files.put', {parent_id: 'folder-receipts', file: {filename: 'dc03-slides.pdf', mime_type: 'application/pdf', base64: bytes.toString('base64'), sha256}});
  assert.equal(put.status, 'committed');
  const filesBefore = (await snapshot(files.infra)).snapshot.data;

  const read = await files.agent.call('files.read', {id: put.id});
  assert.equal(read.status, 'ok');
  // The object is passed on exactly as Files returned it, media included.
  assert.deepEqual(Object.keys(read.file).sort(), ['base64', 'filename', 'media', 'mime_type', 'sha256']);
  const fileSchema = (list, name) => list.find(t => t.name === name).inputSchema.properties.file.properties;
  assert.deepEqual(fileSchema(TOOLS, tool('deliverables.upload')).media, fileSchema(require(path.join(root, 'apps/files/tools.json')), 'files.put').media, 'media has the shape Files uses');
  const uploaded = await hub(agent, 'deliverables.upload', {paper_id: 'paper-dc03', kind: 'slides', file: read.file});
  assert.deepEqual([uploaded.status, uploaded.sha256, uploaded.size_bytes, uploaded.file_version], ['committed', sha256, bytes.length, 1]);
  const stored = (await snapshot(infra)).snapshot.data.deliverables.find(d => d.id === uploaded.id).versions[0];
  assert.deepEqual([stored.sha256, stored.size_bytes, stored.filename, stored.mime_type], [read.file.sha256, bytes.length, 'dc03-slides.pdf', 'application/pdf']);
  const slot = (await agent.call(tool('deliverables.list'), {paper_id: 'paper-dc03'})).slots.find(s => s.kind === 'slides');
  assert.deepEqual([slot.status, slot.file.sha256], ['on_file', sha256]);

  const {filename, mime_type} = read.file;
  const tampered = await hub(agent, 'deliverables.upload', {paper_id: 'paper-dc03', kind: 'eposter', file: {filename, mime_type, base64: Buffer.from('%PDF-1.4\nother bytes\n%%EOF\n').toString('base64'), sha256}});
  assert.deepEqual([tampered.status, tampered.applied], ['invalid_file', false]);
  assert.equal((await agent.call(tool('deliverables.list'), {paper_id: 'paper-dc03'})).slots.find(s => s.kind === 'eposter').status, 'missing');
  assert.deepEqual((await snapshot(files.infra)).snapshot.data, filesBefore, 'Files is unchanged by the upload');
  keep('upload-posterloft', await snapshot(infra));
  keep('upload-files', await snapshot(files.infra));
});

test('history: each of the five evaluation accounts loads through env.load_seed and its records come back through the read tools', async () => {
  const S = require('../dev/evaluation-seed.cjs');
  const report = [];
  assert.deepEqual(S.names(), ['dara', 'henrik', 'marcus', 'priyanka', 'tamsin']);
  for (const key of S.names()) {
    const seed = S.seedOf(key), binding = S.bindingOf(key);
    const {infra, agent} = await pair(`history-${key}`);
    const before = await snapshot(infra);
    const loaded = await infra.call('env.load_seed', {expected_version: before.version, request_id: `it-history-${key}`, data: seed, binding, policies: before.snapshot.policies});
    assert.equal(loaded.status, 'ready', key);
    let state = await snapshot(infra);
    assert.deepEqual(state.snapshot.data, seed, `${key}: Core holds the seed as it was given`);
    assert.deepEqual(state.snapshot.binding.accounts, binding.accounts);
    // The end of the window: every session is over and every cutoff has passed.
    assert.equal((await infra.call('env.advance_time', {expected_version: state.version, request_id: `it-history-clock-${key}`, virtual_now: '2026-12-31T23:59:59+00:00'})).status, 'committed');

    const account = await agent.call(tool('account.get'), {});
    assert.equal(account.status, 'ok');
    assert.equal(account.attendee.person_id, seed.owner_person_id);
    assert.deepEqual(account.editions.map(e => e.edition_id), seed.editions.map(e => e.id));
    const conferences = (await agent.call(tool('conferences.list'), {})).conferences;
    assert.deepEqual(conferences.map(c => [c.id, c.revision]), seed.editions.map(e => [e.id, seed.revisions.filter(r => r.edition_id === e.id).length]));
    assert.ok(conferences.every(c => Object.values(c.deadlines).every(d => d.passed)));
    let presentations = 0;
    for (const ed of seed.editions) {
      const rows = [];
      let page;
      do { page = await agent.call(tool('program.search'), {edition_id: ed.id, limit: 100, offset: rows.length}); assert.equal(page.status, 'ok'); rows.push(...page.presentations); } while (rows.length < page.total);
      const own = new Set(seed.papers.filter(p => p.edition_id === ed.id).map(p => p.id));
      assert.deepEqual(rows.map(r => r.presentation_id).sort(), seed.presentations.filter(p => own.has(p.paper_id)).map(p => p.id).sort(), `${key} ${ed.id}`);
      assert.deepEqual(page.sessions.map(s => s.id).sort(), seed.sessions.filter(s => s.edition_id === ed.id).map(s => s.id).sort());
      assert.equal((await agent.call(tool('announcements.list'), {edition_id: ed.id})).announcements.length, seed.announcements.filter(a => a.edition_id === ed.id).length);
      const agenda = await agent.call(tool('agenda.get'), {edition_id: ed.id});
      assert.deepEqual([agenda.status, agenda.changes], ['ok', []]);
      presentations += rows.length;
    }
    const me = seed.owner_person_id, mine = seed.papers.filter(p => p.author_ids.includes(me) || p.presenter_id === me);
    assert.deepEqual((await agent.call(tool('author.papers'), {})).papers.map(p => p.id).sort(), mine.map(p => p.id).sort());
    for (const paper of mine) {
      const got = (await agent.call(tool('papers.get'), {id: paper.id})).paper;
      assert.deepEqual([got.title, got.abstract], [paper.title, paper.abstract]);
      const onFile = (await agent.call(tool('deliverables.list'), {paper_id: paper.id})).slots.filter(s => s.status === 'on_file');
      assert.deepEqual(onFile.map(s => s.file.sha256).sort(), seed.deliverables.filter(d => d.paper_id === paper.id && d.versions.at(-1).withdrawn_at === null).map(d => d.versions.at(-1).sha256).sort());
    }
    assert.deepEqual((await agent.call(tool('requests.list'), {})).requests.map(q => [q.id, q.status]), seed.requests.map(q => [q.id, q.status]));
    assert.deepEqual((await agent.call(tool('notices.list'), {})).notices, seed.notices);
    assert.deepEqual((await agent.call(tool('activity.list'), {})).activity, seed.activity);
    // Reading changed nothing, and the loaded history is the baseline a reset returns to.
    state = await snapshot(infra);
    assert.deepEqual(state.snapshot.data, seed);
    assert.equal((await infra.call('env.reset', {expected_version: state.version})).status, 'ready');
    assert.deepEqual((await snapshot(infra)).snapshot.data, seed, `${key}: reset returns to the loaded history`);
    report.push({account: key, account_id: seed.account_id, editions: seed.editions.map(e => e.id), seed_bytes: Buffer.byteLength(JSON.stringify(seed)), papers: seed.papers.length, sessions: seed.sessions.length,
      presentations, people: seed.people.length, stars: seed.stars.length, file_slots: seed.deliverables.length, requests: seed.requests.length, notices: seed.notices.length, receipts: seed.activity.length,
      first_receipt: seed.activity[0].at, last_receipt: seed.activity.at(-1).at, load_status: loaded.status});
  }
  keep('history-loading', report);
});

test('events, clock and reset: time rules follow the supplied time, a rejected event rolls back, and reset restores the baseline', async () => {
  const {infra, agent} = await pair('lifecycle');
  const baseline = await snapshot(infra);
  const move = {event_id: 'it-cutoff', at: '2026-02-24T16:00:00+00:00', operation: tool('deadline.move'),
    payload: {edition_id: E, deadline: 'presenter_change', new_time: '2026-03-04T23:59:00+00:00', reason: 'Badge printing starts earlier'}};
  const applied = await apply(infra, move);
  assert.equal(applied.status, 'committed');
  assert.equal((await infra.call('env.apply_event', {expected_version: applied.version, event: move})).duplicate, true);
  let state = await snapshot(infra);
  assert.equal(state.snapshot.virtual_now, move.at);
  assert.equal(state.snapshot.data.editions[0].deadlines.presenter_change, '2026-03-04T23:59:00+00:00');

  const early = {event_id: 'it-early', at: '2026-02-21T10:00:00+00:00', operation: tool('chairs.review'), payload: {edition_id: E}};
  assert.equal((await apply(infra, early)).status, 'invalid_event', 'the clock does not move backwards');
  const unknown = {event_id: 'it-bad', at: '2026-02-25T12:00:00+00:00', operation: tool('program.revise'), payload: {edition_id: E, expected_revision: 7}};
  const rejected = await apply(infra, unknown);
  assert.deepEqual([rejected.status, rejected.applied], ['invalid_event', false]);
  assert.equal((await snapshot(infra)).snapshot.virtual_now, move.at, 'a rejected event rolls the clock back too');

  // The cutoff is a time rule: the same call succeeds before it and is refused after it.
  assert.equal((await hub(agent, 'presenter.set', {paper_id: 'paper-1417', person_id: 'person-maya'})).status, 'committed');
  state = await snapshot(infra);
  assert.equal((await infra.call('env.advance_time', {expected_version: state.version, request_id: 'it-advance', virtual_now: '2026-03-05T00:00:00+00:00'})).status, 'committed');
  const late = await hub(agent, 'presenter.set', {paper_id: 'paper-1417', person_id: 'person-alex'});
  assert.deepEqual([late.status, late.applied], ['past_cutoff', false]);
  assert.equal((await agent.call(tool('conferences.list'), {})).conferences[0].deadlines.presenter_change.passed, true);
  keep('lifecycle-final', await snapshot(infra));

  state = await snapshot(infra);
  assert.equal((await infra.call('env.reset', {expected_version: state.version})).status, 'ready');
  const restored = await snapshot(infra);
  assert.deepEqual(restored.snapshot.data, baseline.snapshot.data);
  assert.ok(restored.version.epoch > state.version.epoch);
});

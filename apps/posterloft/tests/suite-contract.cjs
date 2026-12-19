'use strict';
// The generated contract is what Core registers and what an Agent sees. These checks fail when
// dev/contracts.cjs and the committed JSON drift apart or leave the supported schema subset.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {compile} = require('./schema-validator.cjs');

const pkg = path.resolve(__dirname, '..');
const read = rel => JSON.parse(fs.readFileSync(path.join(pkg, rel), 'utf8'));

const READS = ['account.get', 'conferences.list', 'program.search', 'program.changes', 'sessions.get', 'papers.get', 'agenda.get', 'agenda.export_ics',
  'author.papers', 'deliverables.list', 'requests.list', 'policy.get', 'announcements.list', 'notices.list', 'activity.list'];
const WRITES = ['agenda.star', 'agenda.unstar', 'agenda.acknowledge', 'deliverables.upload', 'deliverables.withdraw', 'presenter.set', 'requests.create', 'requests.withdraw'];
const EVENTS = ['program.revise', 'deadline.move', 'policy.publish', 'announcement.publish', 'registration.update', 'chairs.review'];

test('tool catalog: the 15 reads and 8 writes of the proposal, all named posterloft.<object>.<action>', () => {
  const tools = read('tools.json');
  assert.deepEqual(tools.filter(t => t.read_only).map(t => t.name), READS.map(n => 'posterloft.' + n));
  assert.deepEqual(tools.filter(t => !t.read_only).map(t => t.name), WRITES.map(n => 'posterloft.' + n));
  for (const t of tools) {
    assert.match(t.name, /^posterloft\.[a-z_]+\.[a-z_]+$/);
    assert.ok(t.description && t.scope === t.name && t.resource_target);
  }
});

test('every write requires an observed version and a retry-stable request ID, and returns a receipt', () => {
  for (const t of read('tools.json').filter(t => !t.read_only)) {
    assert.ok(t.inputSchema.required.includes('expected_version'), t.name);
    assert.ok(t.inputSchema.required.includes('request_id'), t.name);
    assert.ok(t.outputSchema.required.includes('receipt_id'), t.name);
  }
});

test('tool, seed, event and state schemas compile in the runtime schema subset', () => {
  for (const t of read('tools.json')) {
    compile(t.inputSchema, pkg);
    compile(t.outputSchema, pkg);
  }
  for (const name of ['seed', 'events', 'state']) compile(read(`schemas/${name}.schema.json`), path.join(pkg, 'schemas'));
});

test('committed JSON equals what dev/contracts.cjs generates', () => {
  const contracts = require('../dev/contracts.cjs');
  assert.deepEqual(read('tools.json'), contracts.tools());
  assert.deepEqual(read('schemas/seed.schema.json'), contracts.seedSchema());
  assert.deepEqual(read('schemas/events.schema.json'), contracts.eventsSchema());
});

test('the manifest lists the six events and the fixture seed and example event match their schemas', () => {
  const manifest = read('app.json');
  assert.deepEqual(manifest.event_types, EVENTS.map(n => 'posterloft.' + n));
  assert.deepEqual(manifest.event_types, require('../dev/contracts.cjs').EVENT_TYPES);
  const seedValid = compile(read('schemas/seed.schema.json'), path.join(pkg, 'schemas'));
  assert.ok(seedValid(read('fixtures/minimal.json')));
  const eventValid = compile(read('schemas/events.schema.json'), path.join(pkg, 'schemas'));
  assert.ok(eventValid(read('examples/scenario.json')));
});

test('the six example events of the proposal are valid events', () => {
  const eventValid = compile(read('schemas/events.schema.json'), path.join(pkg, 'schemas'));
  const examples = [
    {event_id: 'evt-rev-3', at: '2026-02-27T12:00:00+00:00', operation: 'posterloft.program.revise', payload: {edition_id: 'lemma-2026', expected_revision: 2,
      moves: [{presentation_id: 'pres-1482-poster', session_id: 'ps-4', board: '088'}], withdrawals: ['paper-0917'], note: 'Hall B boards renumbered'}},
    {event_id: 'evt-cutoff-1', at: '2026-02-24T16:00:00+00:00', operation: 'posterloft.deadline.move', payload: {edition_id: 'lemma-2026', deadline: 'presenter_change',
      new_time: '2026-03-04T23:59:00+00:00', reason: 'Badge printing starts earlier'}},
    {event_id: 'evt-policy-7', at: '2026-06-10T09:00:00+00:00', operation: 'posterloft.policy.publish', payload: {edition_id: 'solstice-2026', topic: 'poster_boards',
      presentation_type: 'main_poster', version: 2, effective_at: '2026-06-10T09:00:00+00:00', rule: {width_cm: 110, height_cm: 85, orientation: 'landscape'}}},
    {event_id: 'evt-ann-12', at: '2026-03-12T08:00:00+00:00', operation: 'posterloft.announcement.publish', payload: {id: 'ann-12', edition_id: 'lemma-2026',
      title: 'Poster hall opens at 9:30', body: 'Boards are numbered from the east entrance.'}},
    {event_id: 'evt-reg-88', at: '2025-11-20T14:10:00+00:00', operation: 'posterloft.registration.update', payload: {edition_id: 'hearthside-2025', person_id: 'person-okafor', mode: 'virtual'}},
    {event_id: 'evt-review-2', at: '2026-03-05T10:00:00+00:00', operation: 'posterloft.chairs.review', payload: {edition_id: 'lemma-2026'}},
  ];
  for (const event of examples) assert.ok(eventValid(event), event.operation);
  assert.equal(eventValid({...examples[5], payload: {edition_id: 'lemma-2026', extra: true}}), false, 'unknown payload fields are refused');
});

test('the fixture policies follow the platform Apps: scenario reads only, sandbox every tool', () => {
  const tools = read('tools.json'), policies = read('fixtures/policies.json');
  assert.deepEqual(policies.scenario.allow, tools.filter(t => t.read_only).map(t => t.name));
  assert.deepEqual(policies.sandbox.allow, tools.map(t => t.name));
});

test('upload takes the platform file object: four required fields and an optional media description', () => {
  const file = read('tools.json').find(t => t.name === 'posterloft.deliverables.upload').inputSchema.properties.file;
  assert.deepEqual(file.required, ['filename', 'mime_type', 'base64', 'sha256']);
  assert.deepEqual(Object.keys(file.properties), ['filename', 'mime_type', 'base64', 'sha256', 'media']);
  // That media has the shape Files uses is checked against the real Files package in runtime.integration.cjs.
});

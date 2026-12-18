'use strict';
// The frozen interface: the generated files match src/contract.cjs, and every declaration of the
// package agrees with it.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const contract = require('../../src/contract.cjs');
const {compile} = require('../schema-validator.cjs');

const root = path.resolve(__dirname, '../..');
const read = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const CORE_KEYS = ['status', 'app_id', 'version', 'duplicate', 'message', 'applied', 'trace', 'current_version'];

test('tools.json and schemas/events.schema.json are generated from src/contract.cjs', () => {
  assert.deepEqual(require('../../tools/build-tools.cjs').drift(), [], 'run node tools/build-tools.cjs');
});

test('22 operations (16 reads, 6 writes) and 6 events, each with its handler', () => {
  const tools = read('tools.json');
  assert.equal(tools.length, 22);
  assert.equal(tools.filter(t => t.read_only).length, 16);
  assert.equal(new Set(tools.map(t => t.name)).size, 22);
  for (const t of tools) {
    assert.ok(t.name.startsWith(contract.APP_ID + '.'), t.name);
    const writeKeys = ['request_id', 'expected_version'].filter(k => t.inputSchema.required.includes(k));
    assert.equal(writeKeys.length, t.read_only ? 0 : 2, t.name);
  }
  require('../../src/operations.cjs');
  require('../../src/events.cjs');
  assert.deepEqual(read('app.json').event_types, contract.EVENTS.map(e => e.operation));
  for (const e of contract.EVENTS) assert.ok(fs.existsSync(path.join(root, 'src/events', e.file + '.cjs')), e.file);
});

test('business results never use the keys Core adds', () => {
  for (const op of contract.OPERATIONS) {
    for (const key of CORE_KEYS) assert.ok(!Object.hasOwn(op.output, key), op.name + ' returns ' + key);
  }
});

test('every schema of the package compiles with the platform validator', () => {
  for (const t of read('tools.json')) {
    compile(t.inputSchema, root);
    compile(t.outputSchema, root);
  }
  for (const kind of ['seed', 'state', 'events']) compile(read('schemas/' + kind + '.schema.json'), path.join(root, 'schemas'));
});

test('declarations agree: profiles, accepted events, dataset count', () => {
  const reads = contract.OPERATIONS.filter(o => o.read_only).map(o => contract.fullName(o.name));
  const policies = read('fixtures/policies.json');
  assert.deepEqual(policies.scenario.allow, reads);
  assert.deepEqual(policies.sandbox.allow, contract.OPERATIONS.map(o => contract.fullName(o.name)));
  const c = read('contribution/contribution.json');
  assert.deepEqual(c.events.accepts.map(e => e.type), contract.EVENTS.map(e => e.operation));
  const agent = c.interfaces.find(i => i.interface_id === 'agent-mcp');
  assert.deepEqual(agent.operations.map(o => o.name), read('tools.json').map(t => t.name), 'run node runtime/build-contracts.cjs');
  assert.equal(read('contribution/dataset.json').quality_policy.duplicate_records, 'allow');
  assert.equal(read('registry.json').initial_time, read('fixtures/clock.json').initial_time);
});

test('the seed schema uses the contract\'s codes and texts', () => {
  const p = read('schemas/seed.schema.json').properties;
  const items = name => p[name].items.properties;
  const line = items('claims').lines.items.properties;
  const plan = items('plans').versions.items.properties;
  const view = plan.views.additionalProperties.properties;
  const rule = plan.rules.additionalProperties.properties;
  const pairs = [
    [items('members').relationship.enum, contract.ENUMS.relationship],
    [items('procedures').category.enum, contract.ENUMS.category],
    [Object.keys(view.category_pct.properties), contract.ENUMS.category],
    [view.ortho.properties.payment.enum, contract.ENUMS.ortho_payment],
    [rule.limit.properties.period.enum, contract.ENUMS.limit_period],
    [rule.limit.properties.per.enum, contract.ENUMS.limit_per],
    [Object.keys(plan.panels.properties), contract.ENUMS.panel],
    [items('claims').status.enum, contract.ENUMS.claim_status],
    [items('estimates').status.enum, contract.ENUMS.estimate_status_stored],
    [line.outcome.enum, contract.ENUMS.line_outcome],
    [line.reason.enum, Object.values(contract.REASONS)],
    [line.note.enum, Object.values(contract.NOTES)],
    [items('threads').about.properties.kind.enum, contract.ENUMS.about_kind],
    [items('threads').messages.items.properties.from.enum, contract.ENUMS.message_from],
    [p.practice.properties.changes.items.properties.fields.items.properties.field.enum, contract.ENUMS.practice_field]
  ];
  for (const [actual, expected] of pairs) assert.deepEqual(actual, [...expected]);
  assert.deepEqual(items('estimates').lines, items('claims').lines);
  assert.equal(require('../../src/engine/plan.cjs').OUT_OF_NETWORK, contract.OUT_OF_NETWORK);
});

test('contract helpers: tooth, next ID, limit text, benefit year type', () => {
  const {normalizeTooth, nextId, limitText, benefitYearType} = contract;
  assert.equal(normalizeTooth(' 03 '), '3');
  assert.equal(normalizeTooth('32'), '32');
  assert.equal(normalizeTooth('k'), 'K');
  assert.equal(normalizeTooth('  '), null);
  assert.equal(normalizeTooth(null), null);
  for (const bad of ['0', '33', 'U', '1a', 3]) assert.equal(normalizeTooth(bad), false, String(bad));
  assert.equal(nextId('cl-', ['cl-204', 'cl-9', 'es-500', 'cl-x']), 'cl-205');
  assert.equal(nextId('sv-', ['sv-0121']), 'sv-0122');
  assert.equal(nextId('th-', ['th-9']), 'th-10');
  assert.equal(nextId('es-', []), 'es-1');
  assert.equal(limitText({period: 'benefit_year', count: 2, per: 'member'}), '2 per benefit year');
  assert.equal(limitText({period: 'rolling_months', count: 1, months: 60, per: 'member'}), '1 per 60 months');
  assert.equal(limitText({period: 'lifetime', count: 1, per: 'tooth', max_age: 15}), '1 per lifetime per tooth, under age 16');
  assert.equal(limitText({period: 'rolling_months', count: 1, months: 36, per: 'member', min_age: 16}), '1 per 36 months, age 16 and over');
  assert.equal(limitText({period: 'benefit_year', count: 2, per: 'member', min_age: 6, max_age: 18}), '2 per benefit year, ages 6-18');
  assert.equal(limitText({period: 'none', per: 'member'}), 'No limit');
  assert.equal(benefitYearType(1), 'Calendar year');
  assert.equal(benefitYearType(7), 'Starts July 1');
  assert.equal(contract.printDate('2026-03-09'), '03/09/2026');
});

'use strict';
// App-only business tests. They run from this package alone, with no runtime
// import, and check stored records and side effects as well as replies.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const {fixture, event} = require('./support.cjs');
const root = path.resolve(__dirname, '..');
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));

test('package: generated contracts, policies and declarations agree with tools.json', () => {
  assert.deepEqual(require('../dev/contracts.cjs').write(true), [], 'run: node dev/contracts.cjs');
  const manifest = read('app.json'), tools = read('tools.json'), policies = read('fixtures/policies.json'), c = read('contribution/contribution.json');
  assert.deepEqual([manifest.app_id, manifest.version, manifest.dependencies], ['keyhollow', '1.0.0', []]);
  assert.equal(tools.length, 27);
  assert.deepEqual(policies.scenario.allow, tools.filter(t => t.read_only).map(t => t.name));
  assert.deepEqual(policies.sandbox.allow, tools.map(t => t.name));
  for (const t of tools) {
    assert.ok(t.name.startsWith('keyhollow.'));
    if (!t.read_only) for (const key of ['expected_version', 'request_id']) assert.ok(t.inputSchema.required.includes(key), t.name + ' requires ' + key);
  }
  assert.deepEqual(c.interfaces[0].operations.map(o => o.name), tools.map(t => t.name));
  assert.deepEqual(c.events.accepts.map(e => e.type), manifest.event_types);
  assert.equal(c.state.reset_scope, 'app_instance');
  assert.deepEqual(c.messaging, {publishes:[{channel:'channel.email', schema_id:'urn:pale:email-message:2', schema_ref:'schemas/router-message.schema.json',
    status:'implemented', event_type:'org.pale.mail.notification.v1', payload_schema_id:'urn:pale:email-payload:1'}], receives:[], envelope:'cloudevents/1.0'});
  // Every tool and event is exercised by a suite, and documented in the README.
  const suites = fs.readdirSync(__dirname).filter(f => f.startsWith('suite-')).map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  for (const name of [...tools.map(t => t.name), ...manifest.event_types]) {
    assert.ok(suites.includes("'" + name + "'"), 'tested: ' + name);
    assert.ok(readme.includes('`' + name + '`'), 'documented: ' + name);
  }
});

test('package: the wire schema is a byte-identical copy of Mail\'s', {skip:!fs.existsSync(path.join(root, '../../examples/apps/mail'))}, () => {
  const mail = fs.readFileSync(path.join(root, '../../examples/apps/mail/schemas/router-message.schema.json'));
  assert.ok(fs.readFileSync(path.join(root, 'schemas/router-message.schema.json')).equals(mail));
});

test('package: the smoke fixture is valid and starts in the documented situation', () => {
  const f = fixture(), data = f.data;
  assert.deepEqual([data.members.length, data.vaults.length, data.items.length], [3, 3, 12]);
  assert.deepEqual(data.items.map(i => i.type).filter((t, i, all) => all.indexOf(t) === i), ['login', 'card', 'identity', 'note']);
  for (const site of data.items.flatMap(i => i.revisions.flatMap(r => r.values.urls || []))) assert.match(new URL(site).hostname, /\.example$/);
  const cases = read('tests/cases.json');
  assert.equal(f.call(cases.read.name, cases.read.args).account.member_id, 'mem-1');
  assert.equal(typeof f.call(cases.write.name, cases.write.args).id, 'string');
});

test('package: the example scenario is one valid event that changes the default seed', () => {
  const seed = read(read('app.json').fixtures.seed), binding = read(read('app.json').fixtures.binding);
  const f = fixture({seed, binding, now:read('fixtures/clock.json').initial_time}), before = f.data;
  f.event(read('examples/scenario.json'));
  assert.notDeepEqual(f.data, before);
});

test('package: optional diagnostics never change results and carry no secret', () => {
  const run = f => {
    f.call('keyhollow.item.reveal', {id:'item-8', field:'password', purpose:'Guest Wi-Fi'});
    f.event(event('evt-1', '2026-03-02T08:00:00-05:00', 'keyhollow.emergency.requested', {emergency_id:'em-1', message:'Locked out.'}));
    return f.data;
  };
  const on = fixture(), off = fixture({logging:false}), broken = fixture();
  broken.ctx.log = () => { throw new Error('logger offline'); };
  assert.deepEqual(run(on), run(off));
  assert.deepEqual(run(broken), off.data);
  assert.ok(on.logs.length && !off.logs.length);
  assert.ok(!JSON.stringify(on.logs).includes('kh-maple') && !JSON.stringify(on.logs).includes('Locked out'));
});

test('package: derive() reads stored records only and never writes', () => {
  const data = read('fixtures/minimal.json'), copy = structuredClone(data);
  const d = plugin.derive(data, '2026-03-31T09:00:00-04:00');
  assert.equal(d.items.get('item-11').status, 'purged');
  assert.deepEqual(data, copy);
});

require('./suite-rules.cjs');
require('./suite-items.cjs');
require('./suite-organization.cjs');
require('./suite-sharing.cjs');
require('./suite-events.cjs');
require('./suite-seed.cjs');
require('./suite-leak.cjs');
require('./suite-datasets.cjs');

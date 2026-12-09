'use strict';
// App-only business tests. They run from this package alone, with no runtime
// import, and check stored records and side effects as well as replies.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {fixture} = require('./support.cjs');
const root = path.resolve(__dirname, '..');
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));

test('package: generated contracts, policies and declarations agree with tools.json', () => {
  assert.deepEqual(require('../dev/contracts.cjs').write(true), [], 'run: node dev/contracts.cjs');
  const manifest = read('app.json'), tools = read('tools.json'), policies = read('fixtures/policies.json'), c = read('contribution/contribution.json');
  assert.deepEqual([manifest.app_id, manifest.version, manifest.dependencies], ['tripmend', '1.0.0', []]);
  assert.equal(tools.length, 22);
  assert.deepEqual(policies.scenario.allow, tools.filter(t => t.read_only).map(t => t.name));
  assert.deepEqual(policies.sandbox.allow, tools.map(t => t.name));
  for (const t of tools) {
    assert.ok(t.name.startsWith('tripmend.') && !t.name.startsWith('env.'));
    if (!t.read_only) for (const key of ['expected_version', 'request_id']) assert.ok(t.inputSchema.required.includes(key), t.name + ' requires ' + key);
  }
  assert.deepEqual(c.interfaces[0].operations.map(o => o.name), tools.map(t => t.name));
  assert.deepEqual(c.events.accepts.map(e => e.type), manifest.event_types);
  assert.equal(manifest.event_types.length, 6);
  assert.equal(c.state.reset_scope, 'app_instance');
  assert.deepEqual(c.messaging, {publishes:[{channel:'channel.email', schema_id:'urn:pale:email-message:2', schema_ref:'schemas/router-message.schema.json',
    status:'implemented', event_type:'org.pale.mail.notification.v1', payload_schema_id:'urn:pale:email-payload:1'}], receives:[], envelope:'cloudevents/1.0'});
  // Every tool and event is exercised by a suite and documented in the README.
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

test('package: the smoke fixture is valid and holds one account, two policies and three claims', () => {
  const f = fixture(), data = f.data, cases = read('tests/cases.json');
  assert.deepEqual([data.account.travelers.length, data.policies.length, data.claims.length], [3, 2, 3]);
  assert.equal(f.call(cases.read.name, cases.read.args).account.account_id, 'tripmend-dana');
  assert.equal(f.call(cases.write.name, cases.write.args).id, 'cl-4');
});

test('package: the example scenario is one valid event that changes the data', () => {
  const f = fixture(), before = f.data;
  f.event(read('examples/scenario.json'));
  assert.notDeepEqual(f.data, before);
});

require('./suite-rules.cjs');
require('./suite-policies.cjs');
require('./suite-notices.cjs');
require('./suite-claims.cjs');
require('./suite-documents.cjs');
require('./suite-events.cjs');
require('./suite-seed.cjs');
require('./suite-core.cjs');
require('./suite-datasets.cjs');

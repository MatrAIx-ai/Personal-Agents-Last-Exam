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

test('package: generated contracts, the fixture, policies and declarations agree with tools.json', () => {
  assert.deepEqual(require('../dev/contracts.cjs').write(true), [], 'run: node dev/contracts.cjs');
  assert.deepEqual(require('../scripts/fixture.cjs').write(true), [], 'run: node scripts/fixture.cjs');
  assert.deepEqual(require('../scripts/notice-examples.cjs').write(true), [], 'run: node scripts/notice-examples.cjs');
  const manifest = read('app.json'), tools = read('tools.json'), policies = read('fixtures/policies.json'), c = read('contribution/contribution.json');
  assert.deepEqual([manifest.app_id, manifest.version, manifest.dependencies], ['merrowby', '1.0.0', []]);
  assert.equal(tools.length, 23);
  assert.deepEqual(policies.scenario.allow, tools.filter(t => t.read_only).map(t => t.name));
  assert.deepEqual(policies.sandbox.allow, tools.map(t => t.name));
  for (const t of tools) {
    assert.ok(t.name.startsWith('merrowby.') && !t.name.startsWith('env.'));
    if (!t.read_only) for (const key of ['expected_version', 'request_id']) assert.ok(t.inputSchema.required.includes(key), t.name + ' requires ' + key);
  }
  assert.deepEqual(c.interfaces[0].operations.map(o => o.name), tools.map(t => t.name));
  assert.deepEqual(c.events.accepts.map(e => e.type), manifest.event_types);
  assert.equal(manifest.event_types.length, 7);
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

test('package: no file holds a local user path or an email address outside .example', () => {
  const skip = new Set(['node_modules', '.git']), problems = [];
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, {withFileTypes:true})) {
      if (skip.has(entry.name)) continue;
      const file = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) { problems.push(path.relative(root, file) + ' is a symbolic link'); continue; }
      if (entry.isDirectory()) { walk(file); continue; }
      if (!/\.(cjs|js|json|md|html|css|svg|txt)$/.test(entry.name)) continue;
      const text = fs.readFileSync(file, 'utf8');
      if (/\/Users\/|\/home\/[a-z]/.test(text)) problems.push(path.relative(root, file) + ' holds a local user path');
      for (const m of text.matchAll(/[A-Za-z0-9._%+-]+@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g)) {
        if (!m[1].endsWith('.example')) problems.push(path.relative(root, file) + ' holds ' + m[0]);
      }
    }
  };
  walk(root);
  assert.deepEqual(problems, []);
});

test('package: the smoke fixture is valid and holds one account, two books, two applications, one office and three slots', () => {
  const f = fixture(), data = f.data, cases = read('tests/cases.json');
  assert.deepEqual([data.documents.length, data.applications.length, data.offices.length, data.slots.length], [2, 2, 1, 3]);
  assert.equal(f.call(cases.read.name, cases.read.args).account.account_id, 'merrowby-ada');
  assert.equal(f.call(cases.write.name, cases.write.args).id, 'ap-2');
});

test('package: the example scenario is one valid event that changes the data', () => {
  const f = fixture(), before = f.data;
  f.event(read('examples/scenario.json'));
  assert.notDeepEqual(f.data, before);
});

require('./suite-rules.cjs');
require('./suite-renewal.cjs');
require('./suite-appointments.cjs');
require('./suite-events.cjs');
require('./suite-notices.cjs');
require('./suite-seed.cjs');
require('./suite-core.cjs');
if (fs.existsSync(path.join(__dirname, 'suite-datasets.cjs'))) require('./suite-datasets.cjs');

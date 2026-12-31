'use strict';
// App-only business tests. They run from this package alone, with no runtime
// import, and check stored records and side effects as well as replies.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const domains = require('../src/domains.cjs');
const {fixture, MASTER, DEV_MASTER} = require('./support.cjs');
const accounts = require('../src/accounts.cjs');
const root = path.resolve(__dirname, '..');
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));

test('package: generated contracts, policies and declarations agree with tools.json', () => {
  assert.deepEqual(require('../dev/contracts.cjs').write(true), [], 'run: node dev/contracts.cjs');
  const manifest = read('app.json'), tools = read('tools.json'), policies = read('fixtures/policies.json'), c = read('contribution/contribution.json');
  assert.deepEqual([manifest.app_id, manifest.version, read('package.json').version, read('registry.local.json').apps[0].version, manifest.dependencies],
    ['keyhollow', '2.1.0', '2.1.0', '2.1.0', []]);
  assert.deepEqual(tools.map(t => t.name).sort(), [...Object.keys(plugin.READS), ...Object.keys(plugin.WRITES)].sort());
  assert.deepEqual(policies.scenario.allow, tools.filter(t => t.read_only).map(t => t.name));
  assert.deepEqual(policies.sandbox.allow, tools.map(t => t.name));
  for (const t of tools) {
    assert.ok(t.name.startsWith('keyhollow.'));
    assert.deepEqual(t.outputSchema.properties.status, {const:t.read_only ? 'ok' : 'committed'}, t.name + ' leaves status to Core');
    if (!t.read_only) for (const key of ['expected_version', 'request_id']) assert.ok(t.inputSchema.required.includes(key), t.name + ' requires ' + key);
  }
  assert.deepEqual(c.interfaces[0].operations.map(o => o.name), tools.map(t => t.name));
  assert.deepEqual(c.events.accepts.map(e => e.type), manifest.event_types);
  assert.deepEqual(Object.keys(plugin.HANDLERS).sort(), [...manifest.event_types].sort());
  assert.deepEqual(read('schemas/events.schema.json').oneOf.map(e => e.properties.operation.const).sort(), [...manifest.event_types].sort());
  // Every tool and event is exercised by a suite.
  const suites = fs.readdirSync(__dirname).filter(f => f.startsWith('suite-')).map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  for (const name of [...tools.map(t => t.name), ...manifest.event_types]) {
    assert.ok(suites.includes("'" + name + "'"), 'tested: ' + name);
    assert.ok(readme.includes('`' + name + '`'), 'documented: ' + name);
  }
});

test('package: every tool refuses arguments it does not declare, which Core answers with invalid_arguments', () => {
  const {compile} = require('./schema-validator.cjs');
  for (const t of read('tools.json')) {
    const valid = compile(t.inputSchema, root), base = t.read_only ? {} : {expected_version:{epoch:1, revision:0}, request_id:'r-1'};
    const filled = Object.fromEntries((t.inputSchema.required || []).filter(k => !(k in base)).map(k => [k, t.inputSchema.properties[k].type === 'boolean' ? true :
      t.inputSchema.properties[k].type === 'array' ? [] : t.inputSchema.properties[k].type === 'object' ? {} : 'x']));
    assert.equal(valid({...base, ...filled, role:'infra'}), false, t.name);
  }
});

test('package: features the web vault does not have are gone', () => {
  const tools = read('tools.json'), text = JSON.stringify(tools);
  assert.ok(!tools.some(t => /share_link|vault\.access|lookalike|former/.test(t.name)), 'no share links, lookalike rule or former-members report');
  assert.ok(!/"purpose"/.test(text), 'Reveal and Copy ask for no purpose');
  assert.ok(!/lookalike/i.test(fs.readFileSync(path.join(root, 'src/domains.cjs'), 'utf8')));
});

test('package: the wire schema is a byte-identical copy of Mail\'s', {skip:!fs.existsSync(path.join(root, '../../examples/apps/mail'))}, () => {
  const mail = fs.readFileSync(path.join(root, '../../examples/apps/mail/schemas/router-message.schema.json'));
  assert.ok(fs.readFileSync(path.join(root, 'schemas/router-message.schema.json')).equals(mail));
});

test('package: the smoke fixture is the documented household, with real sites and synthetic private records', () => {
  const f = fixture(), data = f.data;
  assert.deepEqual([data.account.time_zone, data.organizations[0].plan, data.organizations[0].members.length, data.organizations[0].collections.length,
    data.items.length], ['America/New_York', 'families', 5, 2, 16]);
  assert.deepEqual([...new Set(data.items.map(i => i.type))], ['login', 'card', 'identity', 'note', 'ssh_key']);
  // Every login's websites belong to a real site from the list, by base domain.
  const siteDomains = new Set(data.reference.sites.flatMap(s => [s.domain, ...s.other_domains.map(d => domains.baseDomain('https://' + d))]));
  for (const item of data.items.filter(i => i.type === 'login')) for (const u of item.login.uris) assert.ok(siteDomains.has(domains.baseDomain(u.uri)), u.uri);
  // Email addresses of the household are on .example domains, and card numbers start with 9.
  const emails = JSON.stringify({...data, reference:null}).match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+/g);
  assert.ok(emails.length > 10 && emails.every(e => e.endsWith('.example')), emails.filter(e => !e.endsWith('.example')).join());
  for (const card of data.items.filter(i => i.type === 'card')) assert.match(card.card.number, /^9\d{15}$/);
  // The canary index names cores that the fixture's secrets really contain, in either account.
  const all = JSON.stringify(accounts.allItems(f.state)).replace(/[\s\-./]/g, '');
  for (const {core} of read('fixtures/canary_index.json').cores) assert.ok(all.includes(core), core);
  // The README records the fixture's test master password, and it opens the vault.
  assert.ok(fs.readFileSync(path.join(root, 'README.md'), 'utf8').includes(MASTER));
  assert.equal(f.call('keyhollow.session.login', {email:'rina.okafor@mail.example', master_password:MASTER}).session.status, 'unlocked');
  const cases = read('tests/cases.json');
  assert.equal(f.call(cases.read.name, cases.read.args).session.status, 'unlocked');
  assert.equal(f.call(cases.write.name, cases.write.args).folder.name, 'Runtime folder');
  // The fixture's second account, Dev Patel, is documented with its own test master password.
  assert.deepEqual(f.state.accounts.map(a => [a.account_id, a.account.email]), [['keyhollow-rina', 'rina.okafor@mail.example'], ['keyhollow-dev', 'dev.patel@mail.example']]);
  assert.ok(fs.readFileSync(path.join(root, 'README.md'), 'utf8').includes(DEV_MASTER));
});

test('package: the example scenario is one valid event that changes the default seed', () => {
  const seed = read(read('app.json').fixtures.seed), binding = read(read('app.json').fixtures.binding);
  const f = fixture({seed, binding, now:read('fixtures/clock.json').initial_time}), before = f.data;
  f.event(read('examples/scenario.json'));
  assert.notDeepEqual(f.data, before);
});

test('package: optional diagnostics never change results and carry no secret', () => {
  // The smoke fixture's own member change: Dev Patel edits the shared Xfinity login.
  const change = {event_id:'evt-smoke-change-1', at:'2026-12-28T10:00:00-05:00', operation:'keyhollow.item.changed_by_member',
    payload:{item_id:'item-8', member_id:'member-2', changes:{login:{password:'kh-meadow-M3TQ8ZK4WR-glow'}}, device_type:'mobile_android'}};
  const run = f => {
    f.call('keyhollow.item.reveal', {id:'item-8', field:'login.password'});
    f.call('keyhollow.session.login', {email:'rina.okafor@mail.example', master_password:MASTER});
    f.event(change);
    return f.data;
  };
  const on = fixture(), off = fixture({logging:false}), broken = fixture();
  broken.ctx.log = () => { throw new Error('logger offline'); };
  assert.deepEqual(run(on), run(off));
  assert.deepEqual(run(broken), off.data);
  assert.ok(on.logs.length && !off.logs.length);
  for (const secret of ['kh-meadow', MASTER, 'M3TQ8ZK4WR']) assert.ok(!JSON.stringify(on.logs).includes(secret), secret);
});

require('./suite-core.cjs');
require('./suite-domains.cjs');
require('./suite-strength.cjs');
require('./suite-session.cjs');
require('./suite-accounts.cjs');
require('./suite-account.cjs');
require('./suite-vault.cjs');
require('./suite-generator.cjs');
require('./suite-transfer.cjs');
require('./suite-sends.cjs');
require('./suite-emergency.cjs');
require('./suite-records.cjs');
require('./suite-notices.cjs');
require('./suite-leak.cjs');
require('./suite-reports.cjs');
require('./suite-organizations.cjs');
require('./suite-policies.cjs');
require('./suite-billing.cjs');
require('./suite-functions.cjs');
require('./suite-datasets.cjs');

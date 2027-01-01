'use strict';
// Real-runtime delivery of Keyhollow notices to Mail 1.3.0 through Infra's
// router. Run from a public checkout: node --test tests/mail.integration.cjs
// Set KEYHOLLOW_EVIDENCE=1 to write evidence/reports/mail-integration.json.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
const available = fs.existsSync(path.join(root, 'runtime/client.cjs')) && fs.existsSync(path.join(root, 'examples/apps/mail'));
const {deliver} = require('../infra/sender.cjs');
const {compile} = require('./schema-validator.cjs');
const wireValid = compile(require('../schemas/router-message.schema.json'), path.join(app, 'schemas'));
const report = {checks:[]};
const check = (name, ok) => { assert.ok(ok, name); report.checks.push(name); };

const mailSeed = {account_id:'mail-rina', owner_person_id:'person-rina', address:'rina.okafor@mail.example', messages:[]};
const mailBinding = {people:[{person_id:'person-rina', name:'Rina Okafor'}], accounts:[{app_id:'mail', account_id:'mail-rina', owner_person_id:'person-rina'}], objects:{}};
// The checks run on the smoke fixture at its own clock, without the DoorDash 2026 breach, which the event
// then reports exactly as Have I Been Pwned publishes it, naming the account holder's address.
const {HIBP_FIELDS, snake} = require('../src/areas/reference.cjs');
const minimal = require('../fixtures/minimal.json'), doordash = minimal.reference.breaches.find(b => b.id === 'DoorDash2026');
const smoke = {data:{...minimal, reference:{...minimal.reference, breaches:minimal.reference.breaches.filter(b => b !== doordash)}},
  binding:require('../fixtures/binding.json'), virtual_now:require('../fixtures/minimal.clock.json').initial_time,
  // The App's default seed is the family dataset, so the smoke fixture brings its own files.
  bundle:require('../dev/bundles.cjs').smokeBundle(), request_id:'mail-load-smoke'};
const breach = {event_id:'evt-breach-doordash-2026', at:'2026-12-28T10:00:00-05:00', operation:'keyhollow.breach.reported',
  payload:{breach:Object.fromEntries(HIBP_FIELDS.map(k => [k, doordash[snake(k)]])), accounts:[mailSeed.address]}};

// One run: Keyhollow and Mail instances, the breach event, and a router with the given configuration.
async function setup(dir, run, {config = 'router.config.json', rinaMail = true} = {}) {
  const {Client} = require(path.join(root, 'runtime/client.cjs'));
  const clients = [], open = async (...args) => { const c = new Client(...args); clients.push(c); await c.initialize(); return c; };
  const mailInfra = await open('mail', 'infra', run, dir, 'kh-mail-infra', {registry:path.join(root, 'examples/registry.mail.json')});
  if (rinaMail) {
    const loaded = await mailInfra.call('env.load_seed', {expected_version:(await mailInfra.call('env.snapshot')).version, data:mailSeed, binding:mailBinding});
    assert.equal(loaded.status, 'ready');
  }
  const mail = await open('mail', 'agent', run, dir, 'kh-mail-reader', {registry:path.join(root, 'examples/registry.mail.json')});
  const registry = path.join(app, 'registry.local.json');
  // The sandbox profile lets the agent connection start a sign-up, as the Web Host's pages do.
  const infra = await open('keyhollow', 'infra', run, dir, 'kh-infra', {registry, initialProfile:'sandbox'});
  assert.equal((await infra.call('env.load_seed', {expected_version:(await infra.call('env.snapshot')).version, ...smoke})).status, 'ready');
  const agent = await open('keyhollow', 'agent', run, dir, 'kh-host-reader', {registry});
  assert.equal((await infra.call('env.apply_event', {expected_version:(await infra.call('env.snapshot')).version, event:breach})).status, 'committed');
  const router = await open(null, null, null, null, 'kh-router', {commandArgs:[path.join(root, 'runtime/messaging/service.cjs'),
    '--config', path.join(app, 'infra', config), '--publisher', 'keyhollow', '--run', run, '--state-dir', dir]});
  const inbox = async () => (await mail.call('mail.search', {folder:'inbox'})).messages;
  const state = async () => (await infra.call('env.snapshot')).snapshot;
  return {mail, infra, agent, router, inbox, state, close:() => Promise.allSettled(clients.map(c => c.close()))};
}

test('Keyhollow notices reach the Mail inbox once, joined to the committed receipt', {skip:!available}, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'keyhollow-mail-')), run = await setup(dir, 'kh-mail');
  try {
    const before = await run.state(), notices = (await run.agent.call('keyhollow.outbound')).notices;
    check('Keyhollow exposes the breach notice in Mail\'s wire shape', notices.length === 1 && notices.every(wireValid) &&
      notices[0].data.content.title === 'Your account was found in the DoorDash (2026) data breach');
    const sent = await deliver({agent:run.agent, router:run.router});
    check('Every notice is committed by the router', sent.rows.length === 1 && sent.rows.every(r => r.status === 'committed'));
    const inbox = await run.inbox();
    check('Mail has one inbox record per notice', inbox.length === 1);
    const alert = notices[0], row = sent.rows[0], received = (await run.mail.call('mail.get', {id:row.event_id})).message;
    check('The Mail record ID is the committed receipt\'s event ID', received.id === row.event_id);
    check('The Mail record carries the notice title, text and source', received.subject === alert.data.content.title &&
      received.body === alert.data.content.body.text && received.from === 'keyhollow@pale.example' && received.to[0] === mailSeed.address &&
      received.thread_id === alert.id && received.folder === 'inbox' && received.read === false);
    check('The delivered body names no login and no secret', !/kh-|K7QX4MP2ZH|item-|share\.keyhollow/.test(received.body));
    const status = await run.router.call('router.publish', {request_id:alert.id, message:alert});
    check('A duplicate publish returns the first receipt', status.status === 'committed' && status.duplicate === true && status.event_id === row.event_id);
    const again = await run.router.call('router.publish', {request_id:'retry-' + alert.id, message:alert});
    check('A retry under a new request ID is also recognised as the same notice', again.duplicate === true && again.event_id === row.event_id);
    check('Mail still holds the notice once', (await run.inbox()).length === 1);
    const after = await run.state();
    check('Publishing changes nothing in Keyhollow', JSON.stringify(after.data) === JSON.stringify(before.data) &&
      after.revision === before.revision);
    const next = await deliver({agent:run.agent, router:run.router, after:sent.cursor});
    check('The sender\'s cursor leaves nothing to resend', next.rows.length === 0);
    // No account holds an address being verified, so its email goes to the bound person, who asked for it at the browser.
    await run.agent.call('keyhollow.signup.start', {expected_version:(await run.infra.call('env.snapshot')).version, request_id:'mail-signup',
      email:'nia.brooks@mail.example', name:'Nia Brooks'});
    const verify = await deliver({agent:run.agent, router:run.router, after:sent.cursor});
    const letter = verify.rows.length === 1 && verify.rows[0].status === 'committed' ? (await run.mail.call('mail.get', {id:verify.rows[0].event_id})).message : null;
    check('A sign-up\'s verification email reaches the bound person\'s inbox', letter?.subject === 'Verify your email' && letter.to[0] === mailSeed.address &&
      /#\/finish-signup\?email=nia\.brooks%40mail\.example&token=[0-9a-f]{32}\./.test(letter.body) && (await run.inbox()).length === 2);
    report.delivered = [...sent.rows, ...verify.rows];
  } finally { await run.close(); fs.rmSync(dir, {recursive:true, force:true}); }
});

test('A refused grant or an unknown recipient leaves Mail and Keyhollow as they were', {skip:!available}, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'keyhollow-mail-'));
  try {
    for (const [name, options, code] of [['no grant', {config:'router.no-grant.config.json'}, 'recipient_not_authorized'],
      ['unknown recipient', {rinaMail:false}, 'recipient_unavailable']]) {
      const run = await setup(dir, 'kh-' + name.replace(' ', '-'), options);
      try {
        const keyhollow = await run.state(), inbox = await run.inbox();
        const sent = await deliver({agent:run.agent, router:run.router});
        check(name + ': the router refuses the first notice with ' + code, sent.rows.length === 1 && sent.rows[0].status === 'rejected' &&
          sent.rows[0].code === code && sent.cursor === null);
        check(name + ': Mail is unchanged', JSON.stringify(await run.inbox()) === JSON.stringify(inbox));
        const after = await run.state();
        check(name + ': Keyhollow is unchanged', JSON.stringify(after.data) === JSON.stringify(keyhollow.data) && after.revision === keyhollow.revision);
      } finally { await run.close(); }
    }
  } finally { fs.rmSync(dir, {recursive:true, force:true}); }
});

test.after(() => {
  if (!process.env.KEYHOLLOW_EVIDENCE || !report.checks.length) return;
  const file = path.join(app, 'evidence/reports/mail-integration.json');
  fs.mkdirSync(path.dirname(file), {recursive:true});
  fs.writeFileSync(file, JSON.stringify({schema:'keyhollow.mail-integration.v1', keyhollow:require('../app.json').version, mail:'1.3.0', runtime:require(path.join(root, 'runtime/package.json')).version,
    node:process.version, checks:report.checks, delivered:report.delivered}, null, 2) + '\n');
});

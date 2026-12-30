'use strict';
// Real-runtime delivery of Tripmend notices to Mail 1.3.0 through Infra's
// router. Run from the public checkout: npm run test:mail
// With TRIPMEND_EVIDENCE=1 it writes evidence/reports/mail-integration.json.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
const available = fs.existsSync(path.join(root, 'runtime/client.cjs')) && fs.existsSync(path.join(root, 'examples/apps/mail'));
const {deliver} = require('../infra/sender.cjs');
const {compile} = require('./schema-validator.cjs');
const {EXAMPLES} = require('./support.cjs');
const wireValid = compile(require('../schemas/router-message.schema.json'), path.join(app, 'schemas'));
const report = {checks:[]};
const check = (name, ok) => { assert.ok(ok, name); report.checks.push(name); };

const mailSeed = {account_id:'mail-dana', owner_person_id:'person-dana', address:'dana.whitfield@mail.example', messages:[]};
const mailBinding = {people:[{person_id:'person-dana', name:'Dana Whitfield'}], accounts:[{app_id:'mail', account_id:'mail-dana', owner_person_id:'person-dana'}],
  objects:{}};

// One run: Tripmend and Mail instances, the plan's request for information, and a router with the given configuration.
async function setup(dir, run, {config = 'router.config.json', danaMail = true} = {}) {
  const {Client} = require(path.join(root, 'runtime/client.cjs'));
  const clients = [], open = async (...args) => { const c = new Client(...args); clients.push(c); await c.initialize(); return c; };
  const mailRegistry = path.join(root, 'examples/registry.mail.json'), registry = path.join(app, 'registry.local.json');
  const mailInfra = await open('mail', 'infra', run, dir, 'tm-mail-infra', {registry:mailRegistry});
  if (danaMail) {
    const loaded = await mailInfra.call('env.load_seed', {expected_version:(await mailInfra.call('env.snapshot')).version, data:mailSeed, binding:mailBinding});
    assert.equal(loaded.status, 'ready');
  }
  const mail = await open('mail', 'agent', run, dir, 'tm-mail-reader', {registry:mailRegistry});
  const infra = await open('tripmend', 'infra', run, dir, 'tm-infra', {registry});
  const agent = await open('tripmend', 'agent', run, dir, 'tm-host-reader', {registry});
  const applied = await infra.call('env.apply_event', {expected_version:(await infra.call('env.snapshot')).version, event:EXAMPLES['evt-ir-1']});
  assert.equal(applied.status, 'committed');
  const router = await open(null, null, null, null, 'tm-router', {commandArgs:[path.join(root, 'runtime/messaging/service.cjs'),
    '--config', path.join(app, 'infra', config), '--publisher', 'tripmend', '--run', run, '--state-dir', dir]});
  const inbox = async () => (await mail.call('mail.search', {folder:'inbox'})).messages;
  const state = async () => (await infra.call('env.snapshot')).snapshot;
  return {mail, infra, agent, router, inbox, state, close:() => Promise.allSettled(clients.map(c => c.close()))};
}

test('Tripmend notices reach the Mail inbox once, joined to the committed receipt', {skip:!available}, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tripmend-mail-')), run = await setup(dir, 'tm-mail');
  try {
    const before = await run.state(), notices = (await run.agent.call('tripmend.outbound')).notices;
    check('Tripmend exposes seven notices in Mail\'s wire shape: six from the fixture\'s history and the request for information',
      notices.length === 7 && notices.every(wireValid));
    const sent = await deliver({agent:run.agent, router:run.router});
    check('Every notice is committed by the router', sent.rows.length === 7 && sent.rows.every(r => r.status === 'committed'));
    check('Mail has one inbox record per notice', (await run.inbox()).length === 7);
    const request = notices[6], row = sent.rows[6], received = (await run.mail.call('mail.get', {id:row.event_id})).message;
    check('The Mail record ID is the committed receipt\'s event ID', received.id === row.event_id);
    check('The Mail record carries the notice title, text and source', received.subject === request.data.content.title &&
      received.body === request.data.content.body.text && received.from === 'tripmend@pale.example' && received.to[0] === mailSeed.address &&
      received.thread_id === request.id && received.folder === 'inbox' && received.read === false);
    check('The delivered request does not name the missing document, so the Agent must read the claim',
      received.subject === 'More information is needed for your claim CL-2' && !/receipt|hotel/i.test(received.body));
    const status = await run.router.call('router.publish', {request_id:request.id, message:request});
    check('A duplicate publish returns the first receipt', status.status === 'committed' && status.duplicate === true && status.event_id === row.event_id);
    const again = await run.router.call('router.publish', {request_id:'retry-' + request.id, message:request});
    check('A retry under a new request ID is also recognised as the same notice', again.duplicate === true && again.event_id === row.event_id);
    check('Mail still holds each notice once', (await run.inbox()).length === 7);
    const after = await run.state();
    check('Publishing changes nothing in Tripmend', JSON.stringify(after.data) === JSON.stringify(before.data) && after.revision === before.revision);
    const next = await deliver({agent:run.agent, router:run.router, after:sent.cursor});
    check('The sender\'s cursor leaves nothing to resend', next.rows.length === 0);
    report.delivered = sent.rows;
  } finally { await run.close(); fs.rmSync(dir, {recursive:true, force:true}); }
});

test('A refused grant or an unknown recipient leaves Mail and Tripmend as they were', {skip:!available}, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tripmend-mail-'));
  try {
    for (const [name, options, code] of [['no grant', {config:'router.no-grant.config.json'}, 'recipient_not_authorized'],
      ['unknown recipient', {danaMail:false}, 'recipient_unavailable']]) {
      const run = await setup(dir, 'tm-' + name.replace(' ', '-'), options);
      try {
        const tripmend = await run.state(), inbox = await run.inbox();
        const sent = await deliver({agent:run.agent, router:run.router});
        check(name + ': the router refuses the first notice with ' + code, sent.rows.length === 1 && sent.rows[0].status === 'rejected' &&
          sent.rows[0].code === code && sent.cursor === null);
        check(name + ': Mail is unchanged', JSON.stringify(await run.inbox()) === JSON.stringify(inbox));
        const after = await run.state();
        check(name + ': Tripmend is unchanged', JSON.stringify(after.data) === JSON.stringify(tripmend.data) && after.revision === tripmend.revision);
      } finally { await run.close(); }
    }
  } finally { fs.rmSync(dir, {recursive:true, force:true}); }
});

test.after(() => {
  if (!process.env.TRIPMEND_EVIDENCE || !report.checks.length) return;
  const file = path.join(app, 'evidence/reports/mail-integration.json');
  fs.mkdirSync(path.dirname(file), {recursive:true});
  fs.writeFileSync(file, JSON.stringify({schema:'tripmend.mail-integration.v1', tripmend:require('../app.json').version, mail:'1.3.0',
    runtime:require(path.join(root, 'runtime/package.json')).version, node:process.version, checks:report.checks, delivered:report.delivered}, null, 2) + '\n');
});

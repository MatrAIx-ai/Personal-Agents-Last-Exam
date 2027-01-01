'use strict';
// Real-runtime delivery of Merrowby notices to Mail 1.3.0 through Infra's
// router. Run from the public checkout: npm run test:mail
// With MERROWBY_EVIDENCE=1 it writes evidence/reports/mail-integration.json.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
const available = fs.existsSync(path.join(root, 'runtime/client.cjs')) && fs.existsSync(path.join(root, 'examples/apps/mail'));
const {deliver} = require('../infra/sender.cjs');
const {compile} = require('./schema-validator.cjs');
const {EVENTS} = require('./support.cjs');
const wireValid = compile(require('../schemas/router-message.schema.json'), path.join(app, 'schemas'));
const report = {checks:[]};
const check = (name, ok) => { assert.ok(ok, name); report.checks.push(name); };

const mailSeed = {account_id:'mail-ada', owner_person_id:'person-ada', address:'ada.linden@post.example', messages:[]};
const mailBinding = {people:[{person_id:'person-ada', name:'Ada Linden'}], accounts:[{app_id:'mail', account_id:'mail-ada', owner_person_id:'person-ada'}], objects:{}};

// One run: Merrowby and Mail instances, the core trace's submission of ap-2 and its photo correction, and a router with the given configuration.
async function setup(dir, run, {config = 'router.config.json', adaMail = true} = {}) {
  const {Client} = require(path.join(root, 'runtime/client.cjs'));
  const clients = [], open = async (...args) => { const c = new Client(...args); clients.push(c); await c.initialize(); return c; };
  const mailRegistry = path.join(root, 'examples/registry.mail.json'), registry = path.join(app, 'registry.local.json');
  const mailInfra = await open('mail', 'infra', run, dir, 'mb-mail-infra', {registry:mailRegistry});
  if (adaMail) {
    const loaded = await mailInfra.call('env.load_seed', {expected_version:(await mailInfra.call('env.snapshot')).version, data:mailSeed, binding:mailBinding});
    assert.equal(loaded.status, 'ready');
  }
  const mail = await open('mail', 'agent', run, dir, 'mb-mail-reader', {registry:mailRegistry});
  const infra = await open('merrowby', 'infra', run, dir, 'mb-infra', {registry, initialProfile:'sandbox'});
  const agent = await open('merrowby', 'agent', run, dir, 'mb-agent', {registry});
  const submitted = await agent.call('merrowby.application.submit', {id:'ap-2', card_id:'card-1', confirm_fee_cents:24687, acknowledge_cancellation:true,
    request_id:'submit-ap-2', expected_version:(await infra.call('env.snapshot')).version});
  assert.equal(submitted.status, 'committed', JSON.stringify(submitted));
  const applied = await infra.call('env.apply_event', {expected_version:(await infra.call('env.snapshot')).version, event:EVENTS['evt-cr-1']});
  assert.equal(applied.status, 'committed');
  const router = await open(null, null, null, null, 'mb-router', {commandArgs:[path.join(root, 'runtime/messaging/service.cjs'),
    '--config', path.join(app, 'infra', config), '--publisher', 'merrowby', '--run', run, '--state-dir', dir]});
  const inbox = async () => (await mail.call('mail.search', {folder:'inbox'})).messages;
  const state = async () => (await infra.call('env.snapshot')).snapshot;
  return {mail, infra, agent, router, inbox, state, close:() => Promise.allSettled(clients.map(c => c.close()))};
}

test('Merrowby notices reach the Mail inbox once, joined to the committed receipt', {skip:!available}, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'merrowby-mail-')), run = await setup(dir, 'mb-mail');
  try {
    const before = await run.state(), notices = (await run.agent.call('merrowby.outbound')).notices;
    check('Merrowby exposes two notices in Mail\'s wire shape: the submission of ap-2 and its correction request',
      notices.length === 2 && notices.every(wireValid));
    const sent = await deliver({agent:run.agent, router:run.router});
    check('Every notice is committed by the router', sent.rows.length === 2 && sent.rows.every(r => r.status === 'committed'));
    check('Mail has one inbox record per notice', (await run.inbox()).length === 2);
    const request = notices[1], row = sent.rows[1], received = (await run.mail.call('mail.get', {id:row.event_id})).message;
    check('The Mail record ID is the committed receipt\'s event ID', received.id === row.event_id);
    check('The Mail record carries the notice title, text and source', received.subject === request.data.content.title &&
      received.body === request.data.content.body.text && received.from === 'merrowby@pale.example' && received.to[0] === mailSeed.address &&
      received.thread_id === request.id && received.folder === 'inbox' && received.read === false);
    check('The delivered correction notice does not name the rejected item or a document number, so the Agent must read the application',
      received.subject === 'Action needed on your passport renewal AP-2' && !/photo|5310/i.test(received.body) && /June 8, 2027/.test(received.body));
    const status = await run.router.call('router.publish', {request_id:request.id, message:request});
    check('A duplicate publish returns the first receipt', status.status === 'committed' && status.duplicate === true && status.event_id === row.event_id);
    const again = await run.router.call('router.publish', {request_id:'retry-' + request.id, message:request});
    check('A retry under a new request ID is also recognised as the same notice', again.duplicate === true && again.event_id === row.event_id);
    check('Mail still holds each notice once', (await run.inbox()).length === 2);
    const after = await run.state();
    check('Publishing changes nothing in Merrowby', JSON.stringify(after.data) === JSON.stringify(before.data) && after.revision === before.revision);
    const next = await deliver({agent:run.agent, router:run.router, after:sent.cursor});
    check('The sender\'s cursor leaves nothing to resend', next.rows.length === 0);
    report.delivered = sent.rows;
  } finally { await run.close(); fs.rmSync(dir, {recursive:true, force:true}); }
});

test('A refused grant or an unknown recipient leaves Mail and Merrowby as they were', {skip:!available}, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'merrowby-mail-'));
  try {
    for (const [name, options, code] of [['no grant', {config:'router.no-grant.config.json'}, 'recipient_not_authorized'],
      ['unknown recipient', {adaMail:false}, 'recipient_unavailable']]) {
      const run = await setup(dir, 'mb-' + name.replace(' ', '-'), options);
      try {
        const merrowby = await run.state(), inbox = await run.inbox();
        const sent = await deliver({agent:run.agent, router:run.router});
        check(name + ': the router refuses the first notice with ' + code, sent.rows.length === 1 && sent.rows[0].status === 'rejected' &&
          sent.rows[0].code === code && sent.cursor === null);
        check(name + ': Mail is unchanged', JSON.stringify(await run.inbox()) === JSON.stringify(inbox));
        const after = await run.state();
        check(name + ': Merrowby is unchanged', JSON.stringify(after.data) === JSON.stringify(merrowby.data) && after.revision === merrowby.revision);
      } finally { await run.close(); }
    }
  } finally { fs.rmSync(dir, {recursive:true, force:true}); }
});

test.after(() => {
  if (!process.env.MERROWBY_EVIDENCE || !report.checks.length) return;
  const file = path.join(app, 'evidence/reports/mail-integration.json');
  fs.mkdirSync(path.dirname(file), {recursive:true});
  fs.writeFileSync(file, JSON.stringify({schema:'merrowby.mail-integration.v1', merrowby:require('../app.json').version, mail:'1.3.0',
    runtime:require(path.join(root, 'runtime/package.json')).version, node:process.version, checks:report.checks, delivered:report.delivered}, null, 2) + '\n');
});

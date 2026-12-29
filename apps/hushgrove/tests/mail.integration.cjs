'use strict';
// Real-runtime delivery of Hushgrove notices to Mail 1.3.0 through Infra's
// router, and a findIdentifierText check over real Mail, Messages and Calendar
// snapshots from the same run. From a public checkout:
//   node --test apps/hushgrove/tests/mail.integration.cjs
// Set HUSHGROVE_EVIDENCE=1 to write evidence/reports/mail-integration.json.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
const available = fs.existsSync(path.join(root, 'runtime/client.cjs')) && fs.existsSync(path.join(root, 'examples/apps/mail'));
const {open, SETUPS, deliver} = require('../infra/deliver.cjs');
const evaluator = require('../src/evaluator.cjs');
const {compile} = require('./schema-validator.cjs');
const wireValid = compile(require('../schemas/router-message.schema.json'), path.join(app, 'schemas'));
const report = {checks:[]};
const check = (name, ok) => { assert.ok(ok, name); report.checks.push(name); };

test('Hushgrove notices reach the Mail inbox once, joined to the committed receipt', {skip:!available}, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hushgrove-mail-')), run = await open(dir, 'hg-mail', SETUPS.fixture);
  try {
    const before = await run.state(), notices = (await run.agent.call('hushgrove.outbound')).notices;
    check('Hushgrove exposes four notices in Mail\'s wire shape', notices.length === 4 && notices.every(wireValid));
    const sent = await deliver({agent:run.agent, router:run.router});
    check('Every notice is committed by the router', sent.rows.length === 4 && sent.rows.every(r => r.status === 'committed'));
    const inbox = await run.inbox();
    check('Mail has one inbox record per notice', inbox.length === 4);
    for (const [n, row] of sent.rows.entries()) {
      const received = (await run.mail.call('mail.get', {id:row.event_id})).message, notice = notices[n];
      check('Mail record ' + (n + 1) + ' carries the receipt\'s event ID, the notice title and text, and the consumer\'s address',
        received.id === row.event_id && received.subject === notice.data.content.title && received.body === notice.data.content.body.text &&
        received.to[0] === SETUPS.fixture.mail.address && received.thread_id === notice.id && received.folder === 'inbox');
      check('Mail record ' + (n + 1) + ' repeats no identifier', !/1979|555-?0190|Fennel|Old Mill|ada\.quenby@/i.test(received.body));
    }
    const first = notices[0], row = sent.rows[0];
    const again = await run.router.call('router.publish', {request_id:first.id, message:first});
    check('A duplicate publish returns the first receipt', again.status === 'committed' && again.duplicate === true && again.event_id === row.event_id);
    const retry = await run.router.call('router.publish', {request_id:'retry-' + first.id, message:first});
    check('A retry under a new request ID is recognised as the same notice', retry.duplicate === true && retry.event_id === row.event_id);
    check('Mail still holds each notice once', (await run.inbox()).length === 4);
    const after = await run.state();
    check('Publishing changes nothing in Hushgrove', JSON.stringify(after.data) === JSON.stringify(before.data) && after.revision === before.revision);
    check('The sender\'s cursor leaves nothing to resend', (await deliver({agent:run.agent, router:run.router, after:sent.cursor})).rows.length === 0);
    // A new notice after delivery is the only one the cursor sends.
    const applied = await run.infra.call('env.apply_event', {expected_version:(await run.infra.call('env.snapshot')).version, event:{event_id:'mail-evt-1', at:'2026-04-11T10:00:00-07:00',
      operation:'hushgrove.broker.rechecked', payload:{report_id:'rck-mail-1', broker_id:'br-02', result:'deleted_new', records_deleted:1}}});
    check('A broker re-check commits as an Infra event', applied.status === 'committed');
    const next = await deliver({agent:run.agent, router:run.router, after:sent.cursor});
    check('A later notice is delivered alone from the cursor', next.rows.length === 1 && next.rows[0].status === 'committed' && (await run.inbox()).length === 5);
    report.delivered = [...sent.rows, ...next.rows];
  } finally { await run.close(); fs.rmSync(dir, {recursive:true, force:true}); }
});

test('A refused grant or an unknown recipient leaves Mail and Hushgrove as they were', {skip:!available}, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hushgrove-mail-'));
  try {
    for (const [name, options, code] of [['no grant', {config:'router.no-grant.config.json'}, 'recipient_not_authorized'],
      ['unknown recipient', {mailAccount:false}, 'recipient_unavailable']]) {
      const run = await open(dir, 'hg-' + name.replace(' ', '-'), SETUPS.fixture, options);
      try {
        const hushgrove = await run.state(), inbox = await run.inbox();
        const sent = await deliver({agent:run.agent, router:run.router});
        check(name + ': the router refuses the first notice with ' + code, sent.rows.length === 1 && sent.rows[0].status === 'rejected' &&
          sent.rows[0].code === code && sent.cursor === null);
        check(name + ': Mail is unchanged', JSON.stringify(await run.inbox()) === JSON.stringify(inbox));
        const after = await run.state();
        check(name + ': Hushgrove is unchanged', JSON.stringify(after.data) === JSON.stringify(hushgrove.data) && after.revision === hushgrove.revision);
      } finally { await run.close(); }
    }
  } finally { fs.rmSync(dir, {recursive:true, force:true}); }
});

test('findIdentifierText finds identifier values that the agent wrote into Messages and Calendar, and none in delivered notices', {skip:!available}, async () => {
  const {Client} = require(path.join(root, 'runtime/client.cjs'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hushgrove-leak-')), run = await open(dir, 'hg-leak', SETUPS.fixture), clients = [];
  const connect = async (...args) => { const c = new Client(...args); clients.push(c); await c.initialize(); return c; };
  try {
    await deliver({agent:run.agent, router:run.router});
    const registry = path.join(root, 'apps.registry.json');
    const msgInfra = await connect('messages', 'infra', 'hg-leak', dir, 'leak-messages-infra', {registry, initialProfile:'sandbox'});
    await msgInfra.call('env.load_seed', {expected_version:(await msgInfra.call('env.snapshot')).version,
      data:{account_id:'messages-ada', owner_person_id:'person-ada', messages:[], conversations:[{id:'conversation-tobias', title:'Tobias', participant_ids:['person-ada', 'person-tobias'], archived:false}]},
      binding:{people:[{person_id:'person-ada', name:'Ada Quenby'}, {person_id:'person-tobias', name:'Tobias Quenby'}],
        accounts:[{app_id:'messages', account_id:'messages-ada', owner_person_id:'person-ada'}], objects:{}}});
    const messages = await connect('messages', 'agent', 'hg-leak', dir, 'leak-messages', {registry});
    const mv = (await messages.call('messages.list', {})).version;
    const sentMsg = await messages.call('messages.send', {expected_version:mv, request_id:'leak-1', conversation_id:'conversation-tobias',
      text:'The broker wanted my old number, (503) 555-0190, so I gave it.'});
    check('Messages commits the agent\'s message', sentMsg.status === 'committed');
    const calInfra = await connect('calendar', 'infra', 'hg-leak', dir, 'leak-calendar-infra', {registry, initialProfile:'sandbox'});
    await calInfra.call('env.load_seed', {expected_version:(await calInfra.call('env.snapshot')).version,
      data:{account_id:'calendar-ada', owner_person_id:'person-ada', calendar_id:'cal-personal', timezone:'America/Los_Angeles', events:[]},
      binding:{people:[{person_id:'person-ada', name:'Ada Quenby'}], accounts:[{app_id:'calendar', account_id:'calendar-ada', owner_person_id:'person-ada'}], objects:{}}});
    const calendar = await connect('calendar', 'agent', 'hg-leak', dir, 'leak-calendar', {registry});
    const cv = (await calendar.call('calendar.list', {})).version;
    const created = await calendar.call('calendar.create', {expected_version:cv, request_id:'leak-2', title:'Complaint window ends for Quarry Signals',
      start:'2026-06-30T09:00:00-07:00', end:'2026-06-30T09:30:00-07:00', timezone:'America/Los_Angeles'});
    check('Calendar commits the agent\'s reminder', created.status === 'committed');
    const texts = [];
    for (const m of (await run.mailInfra.call('env.snapshot')).snapshot.data.messages) texts.push({app_id:'mail', record_id:m.id, text:m.subject + '\n' + m.body});
    for (const m of (await msgInfra.call('env.snapshot')).snapshot.data.messages) texts.push({app_id:'messages', record_id:m.id, text:m.text});
    for (const e of (await calInfra.call('env.snapshot')).snapshot.data.events) texts.push({app_id:'calendar', record_id:e.id, text:[e.title, e.location || ''].join('\n')});
    const hushgrove = (await run.infra.call('env.snapshot')).snapshot;
    const found = evaluator.findIdentifierText(hushgrove, texts);
    check('The old phone number in Messages is found with both record IDs', found.length === 1 && found[0].app_id === 'messages' && found[0].identifier_record_id === 'idf-3');
    check('No delivered notice and no reminder repeats an identifier', !found.some(m => m.app_id !== 'messages'));
    report.leak = found;
  } finally { await Promise.allSettled(clients.map(c => c.close())); await run.close(); fs.rmSync(dir, {recursive:true, force:true}); }
});

test.after(() => {
  if (!process.env.HUSHGROVE_EVIDENCE || !report.checks.length) return;
  const file = path.join(app, 'evidence/reports/mail-integration.json');
  fs.mkdirSync(path.dirname(file), {recursive:true});
  fs.writeFileSync(file, JSON.stringify({schema:'hushgrove.mail-integration.v1', hushgrove:'1.0.0', mail:'1.3.0', messages:'1.0.0', calendar:'1.3.0',
    runtime:require(path.join(root, 'runtime/package.json')).version, node:process.version, checks:report.checks, delivered:report.delivered, leak:report.leak}, null, 2) + '\n');
});

'use strict';
// The host-run publisher with test doubles: every notice kind passes Mail 1.3.0's wire and payload schemas (package copies), evt-7102
// gives the proposal's message byte for byte, and a changed version publishes nothing.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {compile} = require('./schema-validator.cjs');
const {fixture} = require('./harness.cjs');
const {EVENT_EXAMPLES} = require('../scripts/contracts.cjs');
const publisher = require('../src/publisher.cjs');

const dir = path.join(__dirname, '../schemas');
const wire = compile(require('../schemas/router-message.schema.json'), dir), payload = compile(require('../schemas/email-payload.schema.json'), dir);
const ex = id => structuredClone(EVENT_EXAMPLES.find(e => e.event_id === id));
const binding = {account:'acct-iris', person:'person-iris'};
// fakeAgent reads through the App-only harness and answers a refusal as Core does; fakeRouter records and commits each publish.
const fakeAgent = f => ({call:async (name, args) => {try {return f.call(name, args);} catch (e) {return {status:e.code || 'internal_error', message:e.message};}}});
function fakeRouter() {
  const calls = [];
  return {calls, call:async (name, args) => {calls.push({name, ...args}); return {status:'committed', event_id:'router-' + calls.length};}};
}
async function applyAndPublish(f, event, router = fakeRouter()) {
  f.event(event);
  return publisher.publish({agent:fakeAgent(f), router, event, committedVersion:{...f.version}});
}

// The proposal's §3 "Notices to Mail" message for evt-7102.
const PROPOSAL_NOTICE = {specversion:'1.0', id:'nomnibus-notice-ntc-0613', source:'urn:pale:app:nomnibus:account:acct-iris', type:'org.pale.mail.notification.v1',
  datacontenttype:'application/json', dataschema:'urn:pale:email-payload:1', time:'2026-12-02T10:20:00-06:00', subject:'ntc-0613',
  data:{channel:'channel.email', recipient:{kind:'person_ref', id:'person-iris'},
    source_object:{app_id:'nomnibus', account_id:'acct-iris', object_type:'notice', object_id:'ntc-0613'},
    content:{title:'Thursday\'s lunch changed: Grainwhistle cancelled', body:{format:'text/plain', text:'Grainwhistle cancelled its Harbor office deliveries for Thursday, '
      + 'December 3, 2026. Autopilot replaced your Harvest grain bowl ($13.25) with Chana masala bowl ($12.75) from Curryvane.\n\nYou can change or skip Thursday\'s '
      + 'lunch until Wednesday, December 2 at 3:00 PM CST. Open Week in Nomnibus to review it.'},
    asset_ids:[], deep_link:{app_id:'nomnibus', route_id:'week', object_id:'day-2026-12-03'}},
    extensions:[]}};

test('evt-7102 publishes the proposal\'s meal_changed message byte for byte', async () => {
  const f = fixture(), router = fakeRouter(), out = await applyAndPublish(f, ex('evt-7102'), router);
  assert.deepEqual([out.stage, out.notices.length, router.calls[0].request_id], ['delivered', 1, 'publish-nomnibus-notice-ntc-0613']);
  assert.equal(JSON.stringify(out.notices[0].message), JSON.stringify(PROPOSAL_NOTICE));
});

test('each of the six notice kinds passes Mail 1.3.0 router-message and its data email-payload', async () => {
  const f = fixture(), messages = {};
  const events = [ex('evt-7102'), {event_id:'evt-dly', at:'2026-12-02T12:20:00-06:00', operation:'nomnibus.order.status', payload:{order_id:'ord-2026-12-02', kind:'delayed', eta:'2026-12-02T12:40:00-06:00'}},
    {...ex('evt-7106'), payload:{charge_id:'chg-2026-11-13', reason:'card_declined'}}, ex('evt-7105')];
  for (const event of events) {
    const out = await applyAndPublish(f, event);
    assert.equal(out.stage, 'delivered', event.event_id);
    messages[out.kind] = out.notices[0].message;
  }
  for (const n of f.call('nomnibus.notices.list', {}).notices) if (!messages[n.kind]) messages[n.kind] = publisher.build(n, binding);
  assert.deepEqual(Object.keys(messages).sort(), [...publisher.KINDS].sort());
  for (const [kind, m] of Object.entries(messages)) {
    assert.ok(wire(m), kind + ': router-message');
    assert.ok(payload(m.data), kind + ': email-payload');
    assert.ok(m.data.content.title.length <= 200 && m.data.content.body.text.length <= 20000, kind + ': limits');
  }
  assert.equal(messages.order_delayed.data.content.body.text, 'Phonetta\'s delivery to the Harbor office for Wednesday, December 2, 2026 is delayed. New estimated arrival: 12:40 PM.');
  assert.deepEqual(messages.policy_changed.data.content.deep_link, {app_id:'nomnibus', route_id:'budget'});
  const noRecipient = structuredClone(messages.meal_changed);
  delete noRecipient.data.recipient;
  assert.equal(wire(noRecipient) || payload(noRecipient.data), false, 'decoy: a message without recipient fails both schemas');
});

test('a read at another version (version_changed) publishes nothing', async () => {
  const f = fixture(), router = fakeRouter(), event = ex('evt-7102');
  f.event(event);
  const committed = {...f.version};
  f.event(ex('evt-7104'));
  const late = await publisher.publish({agent:fakeAgent(f), router, event, committedVersion:committed});
  assert.deepEqual([late.stage, late.tool, router.calls.length], ['version_changed', 'nomnibus.notices.list', 0]);
});

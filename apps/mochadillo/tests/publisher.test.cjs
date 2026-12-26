'use strict';
// DESIGN.md section 7: the evt-5110 notice and the publisher's version gate, over the harness with a fake router.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {fixture} = require('./harness.cjs');
const c = require('../src/common.cjs');
const {publish} = require('../src/publisher.cjs');

const EVENT = require('../examples/scenario.json');
// The proposal's "Notices to Mail" wire message; the publisher's id carries the source epoch instead.
const PROPOSAL = {specversion:'1.0', id:'mochadillo-notice-egift-eg-0003', source:'urn:pale:app:mochadillo:account:acct-maren', type:'org.pale.mail.notification.v1',
  datacontenttype:'application/json', dataschema:'urn:pale:email-payload:1', time:'2026-12-03T08:05:00-07:00', subject:'eg-0003',
  data:{channel:'channel.email', recipient:{kind:'person_ref', id:'person-maren'},
    source_object:{app_id:'mochadillo', account_id:'acct-maren', object_type:'egift', object_id:'eg-0003'},
    content:{title:'Elise Navarro sent you a $75.00 Mochadillo eGift', body:{format:'text/plain',
      text:'Elise Navarro sent you a $75.00 eGift on Thursday, December 3, 2026: "For the Thursday coffee runs - Elise".\n\nOpen Gift cards in Mochadillo to add it as a new card or onto one of yours.'},
      asset_ids:[], deep_link:{app_id:'mochadillo', route_id:'gift_cards', object_id:'eg-0003'}},
    extensions:[]}};

// The publisher's Agent connection over the harness (a refusal comes back as {status: code}, as over MCP) and a router
// that commits every publish.
const agentOf = f => ({call:async (name, args) => {
  try {return f.call(name, args);} catch (e) {return {status:e.code, message:e.message};}
}});
function fakeRouter() {
  const calls = [];
  return {calls, call:async (name, args) => {calls.push({name, args}); return {status:'committed', event_id:'router-' + calls.length};}};
}
const run = (f, router, committed) => publish({agent:agentOf(f), router, event:EVENT, committed, account:'acct-maren', person:'person-maren'});

test('evt-5110: the egift_received envelope is the proposal wire message with the epoch-bearing id and passes Mail\'s two schemas', async () => {
  const f = fixture();
  f.event(EVENT);
  const committed = f.snapshot().version, router = fakeRouter(), out = await run(f, router, committed);
  assert.equal(out.stage, null);
  assert.equal(out.notices.length, 1);
  const n = out.notices[0];
  assert.deepEqual([n.kind, n.stage, n.request_id], ['egift_received', 'delivered', 'publish-mochadillo-1-evt-5110-eg-0003']);
  assert.deepEqual(n.message, {...PROPOSAL, id:'mochadillo-' + committed.epoch + '-evt-5110-eg-0003'});
  assert.deepEqual(router.calls, [{name:'router.publish', args:{request_id:n.request_id, message:n.message}}]);
  const dir = path.join(__dirname, '../schemas');
  assert.ok(c.compile(require('../schemas/router-message.schema.json'), dir)(n.message));
  assert.ok(c.compile(require('../schemas/email-payload.schema.json'), dir)(n.message.data));
});

test('decoy: a state that moved after the event gives version_changed and publishes nothing', async () => {
  const f = fixture();
  f.event(EVENT);
  const committed = f.snapshot().version;
  f.call('mochadillo.gift_cards.add_egift', {id:'eg-0003', target:{kind:'new_card'}});
  const router = fakeRouter(), out = await run(f, router, committed);
  assert.equal(out.stage, 'version_changed');
  assert.deepEqual([out.notices, router.calls], [[], []]);
});

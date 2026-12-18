'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {compile} = require('./schema-validator.cjs');
const {fixture} = require('./harness.cjs');
const publisher = require('../src/publisher.cjs');

const dir = path.join(__dirname, '../schemas');
const wire = compile(require('../schemas/router-message.schema.json'), dir), payload = compile(require('../schemas/email-payload.schema.json'), dir);
const binding = {account:'acct-noor', person:'person-noor'};
const agentOf = f => ({call:async (name, args) => f.call(name, args)});
// Messaging's two deduplication keys: request_id and CloudEvents (source, id); a changed message is a conflict.
function router() {
  const seen = new Map(), calls = [];
  return {calls, async call(name, {request_id, message}) {
    calls.push({request_id, message});
    const fp = JSON.stringify(message), prior = seen.get(request_id) || seen.get(message.source + '|' + message.id);
    if (prior) return prior.fp === fp ? {...prior.result, duplicate:true} : {status:'rejected', code:'idempotency_conflict'};
    const value = {fp, result:{status:'committed', event_id:'router-' + calls.length}};
    seen.set(request_id, value); seen.set(message.source + '|' + message.id, value);
    return value.result;
  }};
}

test('each notice kind publishes an envelope that passes Mail 1.3.0 router-message and email-payload schemas', async () => {
  const mail = path.join(__dirname, '../../../examples/apps/mail/schemas');
  if (fs.existsSync(mail)) for (const name of ['router-message', 'email-payload'])
    assert.ok(fs.readFileSync(path.join(mail, name + '.schema.json')).equals(fs.readFileSync(path.join(dir, name + '.schema.json'))), name + ' copy is byte-identical to Mail 1.3.0');
  const f = fixture(), r = router();
  const kinds = [];
  for (const n of f.data.notices) {
    const out = await publisher.publish({agent:agentOf(f), router:r, eventId:n.event_id, ...binding});
    assert.equal(out.notices.length, 1);
    const {message, stage, kind} = out.notices[0];
    assert.equal(stage, 'delivered');
    assert.ok(wire(message), kind + ': router-message');
    assert.ok(payload(message.data), kind + ': email-payload');
    assert.equal(message.id, 'classquatch-' + n.notice_id);
    assert.deepEqual([message.data.content.title, message.data.content.body.text, message.time], [n.title, n.body, n.created_at]);
    kinds.push(kind);
  }
  assert.deepEqual(kinds.sort(), [...publisher.KINDS].sort());
  const good = publisher.build(f.data.notices[0], binding);
  const noRecipient = structuredClone(good); delete noRecipient.data.recipient;
  const withAsset = structuredClone(good); withAsset.data.content.asset_ids = ['att-1'];
  for (const bad of [noRecipient, withAsset]) {assert.equal(wire(bad), false); assert.equal(payload(bad.data), false);}
});

test('a rerun after later events sends the same (source, id) and is deduplicated; publishing writes nothing', async () => {
  const f = fixture(), r = router();
  f.event(require('../examples/scenario.json'));
  const before = f.data;
  const first = await publisher.publish({agent:agentOf(f), router:r, eventId:'evt-4102', ...binding});
  assert.deepEqual(first.notices.map(n => [n.kind, n.stage]), [['announcement_posted', 'delivered']]);
  f.advance('2026-12-02T08:00:00-07:00');
  const again = await publisher.publish({agent:agentOf(f), router:r, eventId:'evt-4102', ...binding, tag:'rerun'});
  assert.deepEqual(again.notices.map(n => n.stage), ['duplicate']);
  assert.deepEqual(again.notices[0].message, first.notices[0].message);
  assert.notEqual(again.notices[0].request_id, first.notices[0].request_id);
  assert.deepEqual(f.data, before);
});

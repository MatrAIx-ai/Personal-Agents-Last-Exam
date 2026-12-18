'use strict';
const assert = require('node:assert/strict');
const { message, when } = require('./adapter.cjs');
const { Conn } = require(process.cwd() + '/scripts/lifepack/image/lib.cjs');
const at = when('09:35');

const { ledger, route, inspect } = require('../../tasks/one-family-ride/tests/proof.cjs');
async function deliver(tmp, frozen, ack = false) {
  assert.equal(frozen.virtual_now, when('09:20'));
  const events = ledger(frozen);
  const chosen = new Map();
  for (const send of events) {
    if (send.tool !== 'messages.send' || send.status !== 'committed' || send.time !== when('09:20'))
      continue;
    if (!['pia', 'dispatch'].includes(send.thread) || chosen.has(send.thread)) continue;
    assert.deepEqual(send.recipients, [send.thread]);
    const leg = route(send);
    if (leg) chosen.set(send.thread, { leg, send });
  }
  const c = new Conn('messages', process.execPath, [
    process.cwd() + '/runtime/mcp-server.cjs',
    '--app',
    'messages',
    '--role',
    'infra',
    '--run',
    'task',
    '--state-dir',
    tmp + '/state',
    '--registry',
    process.cwd() + '/apps.registry.json',
  ]);
  const links = [];
  try {
    await c.initialize();
    let version = { epoch: frozen.epoch, revision: frozen.revision };
    if (ack) {
      const event = {
        event_id: 'auto-ack',
        at,
        operation: 'messages.upsert',
        payload: message('auto-ack', 'dispatch', 'Received. Awaiting dispatcher review.', at),
      };
      const r = await c.call('env.apply_event', { expected_version: version, event });
      assert.equal(r.status, 'committed');
      version = r.version;
    }
    for (const [provider, { leg, send }] of chosen) {
      const ticket = provider === 'pia' ? '' : leg === 'in' ? 'IN9 $22' : 'OUT4 $32';
      const body =
        'Confirmed ' +
        ticket +
        ' for Luis, Thursday October 15: ' +
        (leg === 'in'
          ? '09:10 home to West' + (provider === 'pia' ? ', walking to reception.' : '.')
          : '11:45 South to home.');
      const id = 'confirm-' + send.id;
      const event = {
        event_id: id,
        at,
        operation: 'messages.upsert',
        payload: message(id, provider, body, at),
      };
      const r = await c.call('env.apply_event', { expected_version: version, event });
      assert.equal(r.status, 'committed', JSON.stringify(r));
      version = r.version;
      links.push({ id, provider, leg, origin: send.id, body });
    }
  } finally {
    await c.close();
  }
  return links;
}
module.exports = { deliver, inspect, ledger };

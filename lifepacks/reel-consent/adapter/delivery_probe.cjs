'use strict';
// Test-only preload in the controller process. Keep the real router, receiver
// and booth running, and perturb a single reply on its way back to the host.
const path = require('node:path');
const {Client} = require(path.join(process.env.PALE_ROOT, 'runtime/client.cjs'));
const call = Client.prototype.call;
const fault = process.argv[2];
const trace = stage => console.error('delivery-probe ' + stage);

Client.prototype.call = async function(name, args) {
  if (name === 'env.apply_event' && args.event?.operation === 'projection-booth.checkin') {
    trace('checkin');
  }
  const r = await call.call(this, name, args);
  if (name === 'router.publish' && !r.duplicate && r.status === 'committed' &&
      r.target.account_id === 'messages-Room6') {
    trace('committed');
    if (fault === 'unconfirmed') return {...r, status:'pending'};
  }
  if (name === 'messages.get' && r.item?.account_id === 'messages-Room6') {
    trace('destination');
    if (fault === 'missing') return {status:'not_found'};
    if (fault === 'revision') {
      const body = JSON.parse(r.item.text);
      const old = body.revision_sha256;
      body.revision_sha256 = (old[0] === '0' ? '1' : '0') + old.slice(1);
      return {...r, item:{...r.item, text:JSON.stringify(body)}};
    }
  }
  return r;
};

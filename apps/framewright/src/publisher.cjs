'use strict';
// Host-run publisher (the third step of the notice path). Infra runs it with a trusted Agent connection to Framewright
// and a trusted publishing connection to Messaging. It reads the notices the store generated through the public read
// notices.outbound and passes each envelope to router.publish, with a request_id made from the notice ID, so that a
// notice published again is a duplicate with the first receipt. The receipt returns to this caller: Framewright stores
// no delivery outcome, and a delivery is checked in Mail's own records (examples/dependencies.cjs shows the flow).
const APP = require('../app.json').app_id, T = APP + '.';
const requestId = message => 'publish-' + message.id;
const stage = receipt => receipt.status === 'committed' ? (receipt.duplicate ? 'duplicate' : 'delivered') : 'router_rejected';
// Publish every notice after `after` (a notice ID), or all of them. Returns one entry per notice, oldest first.
async function publish({agent, router, after = null}) {
  const read = await agent.call(T + 'notices.outbound', after ? {after} : {});
  if (read.status !== 'ok') return {stage:'source_read', result:read, deliveries:[]};   // signed out, or not allowed: nothing is published
  const deliveries = [];
  for (const message of read.notices) {
    const receipt = await router.call('router.publish', {request_id:requestId(message), message});
    deliveries.push({notice_id:message.id, request_id:requestId(message), stage:stage(receipt), message, result:receipt});
  }
  return {stage:'published', deliveries};
}
module.exports = {publish, requestId};

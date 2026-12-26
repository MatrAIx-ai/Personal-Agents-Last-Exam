'use strict';
// Host-run notice publisher (DESIGN.md section 7; the identity rule of examples/apps/mail/src/publisher.cjs). Right after a
// notice-producing event commits, the caller runs publish() with that event, the version env.apply_event returned, a
// trusted Agent connection to Mochadillo (client mochadillo-publisher) and a trusted publishing connection to Messaging.
// It reads the records through public read tools, publishes nothing unless every read is the committed version, builds one
// envelope per notice (src/notices.cjs), checks it against Mail's two schemas and calls router.publish. Receipts go back
// to the caller only: Mochadillo is never written to and stores no notice status. There is no outbox and no retry here;
// republish() re-sends a preserved envelope when the caller decides to.
//   publish() -> {event_id, stage, reads, notices: [{kind, object_id, request_id, stage, message, result}], halted}
//   stage: source_read, version_changed or source_lifecycle_changed (nothing published), halted, or null once every
//   notice reached Messaging (each notice then carries delivered, duplicate or router_rejected).
const path = require('node:path');
const c = require('./common.cjs');
const notices = require('./notices.cjs');

let schemas = null;
function checked(message) {
  if (!schemas) {
    const dir = path.join(c.PACKAGE_DIR, 'schemas');
    schemas = {wire:c.compile(require('../schemas/router-message.schema.json'), dir), payload:c.compile(require('../schemas/email-payload.schema.json'), dir)};
  }
  if (!schemas.wire(message) || !schemas.payload(message.data)) throw new Error('Notice ' + message.id + ' does not match Mail\'s router-message and email-payload schemas.');
  return message;
}

// Messaging's answers: a stop_run or unknown acknowledgement halts the run (nothing retried or rolled back); any other
// rejection is reported and the next notice is tried.
function stageOf(r) {
  if (!r || r.stop_run || r.status === 'unknown' || r.status === 'halted') return 'halted';
  if (r.status === 'committed') return r.duplicate ? 'duplicate' : 'delivered';
  return 'router_rejected';
}
async function send(router, request_id, message) {
  let result;
  try {result = await router.call('router.publish', {request_id, message});} catch (e) {result = {status:'unknown', code:'publish_unconfirmed', message:String(e && e.message || e)};}
  return {request_id, stage:stageOf(result), result};
}

// The public reads that show what an event touched (DESIGN.md section 7). Each step returns the records to build from,
// or a refused read.
const READS = {
  'gift_card.received': async (read, p) => {
    const r = await read('gift_cards.list', {});
    return r.status !== 'ok' ? {refused:r} : {build:() => r.egifts.filter(e => e.egift_id === p.egift_id).map(notices.egiftReceived)};
  },
  'offer.issued': async (read, p) => {
    const r = await read('offers.list', {});
    return r.status !== 'ok' ? {refused:r} : {build:() => r.offers.filter(o => o.offer_id === p.offer_id).map(notices.offerIssued)};
  },
  'order.timeout': (read, p, eventId) => orders(read, [p.order_id], eventId),
  'order.cancelled_by_store': (read, p, eventId) => orders(read, [p.order_id], eventId),
  'store.hours_changed': async (read, p, eventId) => {
    if (p.kind === 'reopen') return {build:() => []};
    const r = await read('orders.list', {store_id:p.store_id, order_status:'cancelled', limit:500});
    return r.status !== 'ok' ? {refused:r} : orders(read, r.orders.map(o => o.order_id).sort(), eventId);
  }
};
async function orders(read, ids, eventId) {
  const views = [];
  for (const id of ids) {
    const r = await read('orders.get', {id});
    if (r.status !== 'ok') return {refused:r};
    views.push(r.order);
  }
  return {build:() => views.map(o => notices.forOrder(o, eventId)).filter(Boolean)};
}

async function publish({agent, router, event, committed, account, person, tag = 'publish'}) {
  const reads = [], out = {event_id:event.event_id, stage:null, reads, notices:[], halted:false};
  const step = READS[event.operation.slice(c.PREFIX.length)];
  if (!step) return out;
  const read = async (name, args) => {
    let r;
    try {r = await agent.call(c.PREFIX + name, args);} catch (e) {r = {status:'unknown', message:String(e && e.message || e)};}
    reads.push({tool:c.PREFIX + name, args, status:r.status, version:r.version || null});
    return r;
  };
  // (1) every read first; (2) each read is the committed version; only then (3) build and check, (4) publish in order.
  const found = await step(read, event.payload || {}, event.event_id);
  if (found.refused) return {...out, stage:'source_read', result:found.refused};
  for (const r of reads) {
    const v = r.version || {}, code = v.epoch !== committed.epoch ? 'source_lifecycle_changed' : v.revision !== committed.revision ? 'version_changed' : null;
    if (code) return {...out, stage:code, result:{status:'rejected', code, committed:{...committed}, observed:r.version}};
  }
  const epoch = reads.length ? reads[0].version.epoch : committed.epoch;
  const messages = found.build().map(n => ({kind:n.kind, object_id:n.object_id,
    message:checked(notices.envelope(n, {account, person, epoch, eventId:event.event_id}))}));
  for (const m of messages) {
    const sent = await send(router, tag + '-' + m.message.id, m.message);
    out.notices.push({kind:m.kind, object_id:m.object_id, request_id:sent.request_id, stage:sent.stage, message:m.message, result:sent.result});
    if (sent.stage === 'halted') return {...out, stage:'halted', halted:true};
  }
  return out;
}

// A transport retry: the preserved envelope keeps its event identity, so Messaging deduplicates it on (source, id) even
// under a new request ID. A fresh send after a reset goes through publish(), which reads the new epoch.
async function republish({router, message, requestId}) {
  return {...await send(router, requestId, checked(message)), message};
}

module.exports = {publish, republish, stageOf};

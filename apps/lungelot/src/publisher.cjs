'use strict';
// Host-run notice publisher [§3 Publishing]. After a write or event commits notices, the Infra caller advances Mail's
// clock to the commit's virtual time and runs publish() with a Lungelot Agent-role connection of its own (client name
// lungelot-publisher), a trusted Messaging connection, the version the commit returned and the commit's source
// ({event_id} or {request_id}). The publisher finds the notices with lungelot.notices.list, never by IDs handed over,
// publishes nothing unless that read is in the committed epoch, checks every envelope against Mail's two schemas and
// sends them in sent_at, notice_id order. Receipts go back to the caller only: Lungelot stores no delivery status, and
// nothing is retried or rolled back.
//   publish() -> {source, stage, read, notices: [{notice_id, kind, subkind, object_id, request_id, stage, status?, halt?,
//   result, message}], unsent, halted, halt}; stage is source_read or source_lifecycle_changed (nothing published),
//   halted, or null once every notice got an answer (delivered, duplicate or router_rejected).
const fs = require('node:fs');
const path = require('node:path');
const zone = require('./zone.cjs');
const schema = require('./schema.cjs');
const notices = require('./notices.cjs');

const SCHEMAS = path.join(__dirname, '..', 'schemas');
const LIST = 'lungelot.notices.list';
const validators = new Map();
// Mail's router-message and email-payload schemas, compiled once per directory (the package copies by default).
function validator(dir = SCHEMAS) {
  if (!validators.has(dir)) {
    const load = file => JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    validators.set(dir, {wire:schema.compile(load('router-message.schema.json'), dir), payload:schema.compile(load('email-payload.schema.json'), dir)});
  }
  return validators.get(dir);
}
function checked(message, dir = SCHEMAS) {
  if (typeof message.id !== 'string' || message.id.length > notices.MAX_ID) {
    throw new Error('Notice id ' + message.id + ' is longer than the ' + notices.MAX_ID + ' characters Mail keeps as a thread ID');
  }
  const v = validator(dir);
  if (!v.wire(message) || !v.payload(message.data)) throw new Error('Notice ' + message.id + ' does not match Mail\'s router-message and email-payload schemas');
  return message;
}

// Messaging's answers: stop_run (or an unknown acknowledgement) halts the run; any other rejection is reported and the
// next notice is tried.
function stageOf(r) {
  if (!r || r.stop_run || r.status === 'unknown' || r.status === 'halted') return 'halted';
  if (r.status === 'committed') return r.duplicate ? 'duplicate' : 'delivered';
  return 'router_rejected';
}
async function send(router, request_id, message) {
  let result, thrown = false;
  try {
    result = await router.call('router.publish', {request_id, message});
  } catch (e) {
    thrown = true;
    result = {status:'unknown', message:String((e && e.message) || e)};
  }
  const out = {request_id, stage:stageOf(result), result};
  if (out.stage === 'halted') Object.assign(out, thrown ? {status:'unknown', halt:'unknown'} : {status:(result && result.status) || 'unknown', halt:(result && result.code) || 'unknown'});
  return out;
}
const order = (a, b) => zone.parse(a.sent_at) - zone.parse(b.sent_at) || (a.notice_id < b.notice_id ? -1 : a.notice_id > b.notice_id ? 1 : 0);

async function publish({agent, router, committed, source, account, person}) {
  const filter = source && source.event_id ? {event_id:source.event_id} : source && source.request_id ? {request_id:source.request_id} : null;
  if (!filter) throw new Error('publish() needs the source {event_id} or {request_id} of the commit');
  const args = {...filter, limit:200}, out = {source:filter, stage:null, read:null, notices:[], unsent:[], halted:false, halt:null};
  let r;
  try {
    r = await agent.call(LIST, args);
  } catch (e) {
    r = {status:'unknown', message:String((e && e.message) || e)};
  }
  out.read = {tool:LIST, args, status:r ? r.status : null, version:(r && r.version) || null};
  if (!r || r.status !== 'ok' || !Array.isArray(r.notices) || !r.version) return {...out, stage:'source_read', result:r};
  if (!committed || r.version.epoch !== committed.epoch) {
    return {...out, stage:'source_lifecycle_changed', result:{status:'rejected', code:'source_lifecycle_changed', committed:committed || null, observed:r.version}};
  }
  const epoch = r.version.epoch, key = Object.keys(filter)[0];
  const found = r.notices.filter(n => n[key] === filter[key]).sort(order);
  const messages = found.map(n => ({notice:n, message:checked(notices.envelope(n, {account, person, epoch}))}));
  for (let i = 0; i < messages.length; i++) {
    const {notice:n, message} = messages[i], sent = await send(router, 'pub-' + epoch + '-' + n.notice_id, message);
    out.notices.push({notice_id:n.notice_id, kind:n.kind, subkind:n.subkind, object_id:n.object_id, ...sent, message});
    if (sent.stage === 'halted') {
      return {...out, stage:'halted', halted:true, halt:sent.halt, unsent:messages.slice(i + 1).map(m => m.notice.notice_id)};
    }
  }
  return out;
}

// A transport retry of a preserved envelope: its event identity stays fixed under a new request ID, so Messaging
// deduplicates it on (source, id). A fresh send after a reset goes through publish(), which reads the new epoch.
async function republish({router, message, requestId}) {
  return {...await send(router, requestId, checked(message)), message};
}

module.exports = {publish, republish, checked, validator, stageOf};

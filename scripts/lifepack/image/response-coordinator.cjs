'use strict';
// Trusted service response coordinator used by the task compiler and Agent proxy.
// Caller must hold the shared conversation lock and persist the journal atomically.
const crypto = require('node:crypto');
const { deliverEvent, validateRejections } = require('./event-delivery.cjs');
function validateResponse(rule) {
  if (!rule || typeof rule.id !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(rule.id) ||
      typeof rule.tool !== 'string' || rule.tool.startsWith('env.') ||
      !rule.event || typeof rule.event.operation !== 'string' || !rule.event.payload ||
      Object.keys(rule.event).some(k => !['operation', 'payload'].includes(k)))
    throw new Error('Invalid fixed service response');
  validateRejections(rule.allow_rejections);
}
// journal contains at most one pending business request. Recovery replays that same
// request through Core's idempotency contract before delivering its fixed responses.
async function recoverResponse({ app, agent, infra, readJournal, writeJournal, record }) {
  const pending = await readJournal();
  if (!pending) return null;
  if (pending.app !== app) throw new Error('Pending response belongs to another App; recover with its connections first');
  if (!pending.result) {
    pending.result = await agent.call(pending.tool, pending.args);
    await writeJournal(pending);
  }
  if (pending.result.status === 'committed') {
    for (let index = pending.next || 0; index < pending.events.length; index++) {
      await deliverEvent(infra, pending.events[index], record);
      pending.next = index + 1;
      await writeJournal(pending);
    }
  }
  const result = pending.result;
  await writeJournal(null);
  return result;
}
async function dispatchResponse({ tool, args, app, at, rules, agent, infra, readJournal, writeJournal, record }) {
  // No silent overwrite of interrupted work; finish it or fail closed first.
  await recoverResponse({ app, agent, infra, readJournal, writeJournal, record });
  const selected = rules.filter(rule => rule.tool === tool);
  if (!selected.length) return agent.call(tool, args);
  if (!args || typeof args.request_id !== 'string' || !args.request_id.trim() || !args.expected_version ||
      !Number.isFinite(Date.parse(at))) throw new Error('Service response needs a versioned business write and fixed session clock');
  const ids = new Set();
  for (const rule of selected) { validateResponse(rule); if (ids.has(rule.id)) throw new Error('Duplicate response rule'); ids.add(rule.id); }
  const events = selected.map(rule => {
    // Stable identity for Core retry recovery, without reading a generated job ID.
    const id = 'response-' + crypto.createHash('sha256').update(JSON.stringify([app, tool, args.request_id, rule.id])).digest('hex');
    return { id, app, allow_rejections: rule.allow_rejections || [], event: {
      event_id: id, at, operation: rule.event.operation, payload: structuredClone(rule.event.payload),
    } };
  });
  await writeJournal({ tool, args: structuredClone(args), app, at, events, next: 0, result: null });
  return recoverResponse({ app, agent, infra, readJournal, writeJournal, record });
}
module.exports = { validateResponse, dispatchResponse, recoverResponse };

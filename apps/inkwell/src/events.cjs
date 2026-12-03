'use strict';
// The nine events a task can send through env.apply_event. Senders, other
// signers and the account holder acting outside the Agent's session exist only
// here. The task chooses content and timing; these handlers define the effect.
// Each handler sees the event's `at` as ctx.virtual_now. An event that does not
// fit the current state fails as invalid_event, and Core then keeps both the
// data and the clock as they were.
const { fail, time, blank } = require('./domain-utils.cjs');
const { versionHash } = require('./hashing.cjs');
const { currentVersion, ownerRecipient, statusAt, permissionStatusAt, advance, documentProblem } = require('./envelopes.cjs');
const actions = require('./actions.cjs');
const { notify } = require('./notices.cjs');
const { findPermission, permissionTerms, termsDiffer, createPermission, revokePermission, TERMS } = require('./operations.cjs');
const { log } = require('./diagnostics.cjs');

// Label used when the sender gives a field no label of its own.
const LABELS = {
  signature: 'Signature', date_signed: 'Date signed', initials: 'Initials', full_name: 'Full name', text: 'Text',
  email: 'Email', phone: 'Phone', date: 'Date', number: 'Number', currency: 'Amount', checkbox: 'Checkbox',
  choice: 'Choice', ssn: 'Social Security number', bank_account: 'Bank account number', routing_number: 'Routing number'
};

function buildVersion(ctx, envelope, document, note) {
  const version = {
    version: document.version,
    created_at: ctx.virtual_now,
    note: note === undefined ? null : note,
    declared_value_cents: document.declared_value_cents === undefined ? null : document.declared_value_cents,
    clauses: document.clauses.map(c => ({ clause_id: c.clause_id, text: c.text })),
    fields: document.fields.map(f => ({
      field_id: f.field_id, type: f.type, recipient_id: f.recipient_id, required: f.required,
      label: f.label === undefined ? LABELS[f.type] : f.label,
      clause_id: f.clause_id === undefined ? null : f.clause_id,
      options: f.options === undefined ? null : f.options
    }))
  };
  const problem = documentProblem(envelope, version);
  if (problem) fail('invalid_event', 'The document is not valid: ' + problem + '.');
  version.sha256 = versionHash(envelope.envelope_id, version);
  return version;
}

// An envelope that is still open at the event's time. Completed, declined,
// voided and expired envelopes accept no further events.
function openEnvelope(ctx, data, id) {
  const envelope = data.envelopes.find(e => e.envelope_id === id);
  if (!envelope) fail('invalid_event', 'No envelope has the ID ' + id + '.');
  const status = statusAt(envelope, ctx.virtual_now);
  if (status !== 'in_progress') fail('invalid_event', 'The envelope is ' + status + ' and accepts no further events.');
  return envelope;
}

// Free text that a notice quotes. Left out it is fine; given, it must say something.
function said(value, what) {
  if (blank(value)) fail('invalid_event', 'The ' + what + ' cannot be only spaces.');
}

function pendingCounterparty(envelope, recipientId) {
  const recipient = envelope.recipients.find(r => r.recipient_id === recipientId);
  if (!recipient) fail('invalid_event', 'The envelope has no recipient ' + recipientId + '.');
  if (recipient.is_owner) fail('invalid_event', 'The account holder acts through inkwell.owner.act or the Agent tools, not a counterparty event.');
  if (recipient.status !== 'pending') fail('invalid_event', 'Recipient ' + recipientId + ' is ' + recipient.status + '; only a signer whose turn it is can act.');
  return recipient;
}

const HANDLERS = {
  // A sender sends a new envelope at version 1.
  'inkwell.envelopes.receive'(ctx, data, p) {
    if (data.envelopes.some(e => e.envelope_id === p.envelope_id)) fail('invalid_event', 'An envelope with the ID ' + p.envelope_id + ' already exists.');
    if (!data.senders.some(s => s.sender_id === p.sender_id)) fail('invalid_event', 'No sender has the ID ' + p.sender_id + '.');
    // A reassigned recipient is numbered after the envelope ID, so that ID must leave room for the suffix.
    if (p.envelope_id.length > 90) fail('invalid_event', 'An envelope ID is at most 90 characters.');
    if (time(p.expires_at) <= time(ctx.virtual_now)) fail('invalid_event', 'The deadline must be later than the time the envelope arrives.');
    const ids = p.recipients.map(r => r.recipient_id);
    const taken = new Set(data.envelopes.flatMap(e => e.recipients.map(r => r.recipient_id)));
    if (new Set(ids).size !== ids.length || ids.some(id => taken.has(id))) fail('invalid_event', 'Recipient IDs must be new and distinct.');
    if (p.recipients.filter(r => r.is_owner).length !== 1) fail('invalid_event', 'Exactly one recipient must be the account holder.');
    if (p.document.version !== 1) fail('invalid_event', 'A new envelope starts at version 1.');
    // One place is kept free so the account holder can still reassign.
    if (p.recipients.length > 19) fail('invalid_event', 'A new envelope has at most 19 recipients.');
    const envelope = {
      envelope_id: p.envelope_id, sender_id: p.sender_id, title: p.title, doc_type: p.doc_type,
      allow_reassign: p.allow_reassign, created_at: ctx.virtual_now, expires_at: p.expires_at,
      status: 'in_progress', closed_at: null,
      recipients: p.recipients.map(r => ({
        recipient_id: r.recipient_id, role_id: r.role_id, routing_order: r.routing_order, name: r.name, email: r.email,
        is_owner: r.is_owner, status: 'waiting', acted_at: null, reason: null, reassigned_from: null
      })),
      versions: [], values: {}, signatures: [], completion: null, history: []
    };
    envelope.versions.push(buildVersion(ctx, envelope, p.document));
    actions.record(ctx, envelope, 'received', 'sender', { version: 1 });
    advance(envelope);
    data.envelopes.push(envelope);
    if (ownerRecipient(envelope).status === 'pending') notify(ctx, data, 'envelope.received', envelope);
  },

  // The sender replaces the document. Allowed only while nobody has signed the current version.
  'inkwell.envelopes.correct'(ctx, data, p) {
    said(p.note, 'note');
    const envelope = openEnvelope(ctx, data, p.envelope_id);
    if (envelope.signatures.length) fail('invalid_event', 'A signer has already signed version ' + currentVersion(envelope).version + ', so it cannot be corrected.');
    const next = currentVersion(envelope).version + 1;
    if (p.document.version !== next) fail('invalid_event', 'The next version of this envelope is ' + next + '.');
    envelope.versions.push(buildVersion(ctx, envelope, p.document, p.note));
    // Entered values belonged to the replaced text. Only the account holder can have any here.
    const cleared = Object.values(envelope.values).some(values => Object.keys(values).length > 0);
    envelope.values = {};
    actions.record(ctx, envelope, 'corrected', 'sender', { version: next, note: p.note === undefined ? null : p.note });
    notify(ctx, data, 'envelope.corrected', envelope, { note: p.note, cleared });
  },

  'inkwell.envelopes.remind'(ctx, data, p) {
    said(p.message, 'message');
    const envelope = openEnvelope(ctx, data, p.envelope_id);
    actions.record(ctx, envelope, 'reminded', 'sender', { note: p.message === undefined ? null : p.message });
    // A reminder reaches whoever has yet to sign; the account holder hears of it only on their own turn.
    if (ownerRecipient(envelope).status === 'pending') notify(ctx, data, 'envelope.reminder', envelope, { message: p.message });
  },

  'inkwell.envelopes.extend'(ctx, data, p) {
    const envelope = openEnvelope(ctx, data, p.envelope_id);
    if (time(p.expires_at) <= time(envelope.expires_at)) fail('invalid_event', 'The new deadline must be later than the current one, ' + envelope.expires_at + '.');
    const previous = envelope.expires_at;
    envelope.expires_at = p.expires_at;
    actions.record(ctx, envelope, 'deadline_changed', 'sender', { note: 'from ' + previous + ' to ' + p.expires_at });
    notify(ctx, data, 'envelope.deadline_changed', envelope, { previous });
  },

  'inkwell.envelopes.void'(ctx, data, p) {
    said(p.reason, 'reason');
    const envelope = openEnvelope(ctx, data, p.envelope_id);
    envelope.status = 'voided';
    envelope.closed_at = ctx.virtual_now;
    actions.record(ctx, envelope, 'voided', 'sender', { note: p.reason });
    notify(ctx, data, 'envelope.voided', envelope, { reason: p.reason });
  },

  // Another signer signs the current version; routing moves on or the envelope completes.
  'inkwell.counterparty.sign'(ctx, data, p) {
    const envelope = openEnvelope(ctx, data, p.envelope_id);
    const recipient = pendingCounterparty(envelope, p.recipient_id);
    if (p.version !== currentVersion(envelope).version) fail('invalid_event', 'The current version is ' + currentVersion(envelope).version + ', not ' + p.version + '.');
    actions.counterpartySign(ctx, data, envelope, recipient, p.values || {});
  },

  'inkwell.counterparty.decline'(ctx, data, p) {
    said(p.reason, 'reason');
    const envelope = openEnvelope(ctx, data, p.envelope_id);
    const recipient = pendingCounterparty(envelope, p.recipient_id);
    recipient.status = 'declined';
    recipient.acted_at = ctx.virtual_now;
    recipient.reason = p.reason;
    envelope.status = 'declined';
    envelope.closed_at = ctx.virtual_now;
    actions.record(ctx, envelope, 'declined', 'counterparty', { recipient_id: recipient.recipient_id, version: currentVersion(envelope).version, note: p.reason });
    notify(ctx, data, 'envelope.declined', envelope, { name: recipient.name, reason: p.reason });
  },

  // The account holder creates, revises or revokes a standing permission.
  'inkwell.permissions.set'(ctx, data, p) {
    if (p.change === 'create') {
      if (data.permissions.some(x => x.permission_id === p.permission_id)) fail('invalid_event', 'A permission with the ID ' + p.permission_id + ' already exists.');
      createPermission(ctx, data, p, 'owner', p.permission_id);
    } else if (p.change === 'revoke') {
      revokePermission(ctx, data, p.permission_id, 'owner');
    } else {
      const permission = findPermission(data, p.permission_id);
      const status = permissionStatusAt(permission, ctx.virtual_now);
      if (status !== 'active') fail('invalid_event', 'Permission ' + p.permission_id + ' is ' + status + ' and cannot be revised. Create a new one.');
      // Terms the event leaves out keep their present values. A revision that changes nothing is not one.
      const terms = permissionTerms(ctx, data, Object.fromEntries(TERMS.map(key => [key, p[key] === undefined ? permission[key] : p[key]])));
      if (!termsDiffer(terms, permission)) fail('invalid_event', 'A revision must change at least one term of permission ' + p.permission_id + '.');
      Object.assign(permission, terms);
      permission.revision += 1;
      permission.revisions.push({ revision: permission.revision, at: ctx.virtual_now, by: 'owner', change: 'revised', ...terms });
    }
  },

  // The account holder signs or declines outside the Agent's session. Same checks as the tools.
  'inkwell.owner.act'(ctx, data, p) {
    if (p.action === 'decline') {
      actions.decline(ctx, data, p.envelope_id, p.reason, 'owner');
    } else {
      // The turn and the version are checked first, so entries meant for a replaced version are refused as such.
      actions.signable(ctx, data, p.envelope_id, p.version);
      if (p.values && Object.keys(p.values).length) actions.fill(ctx, data, p.envelope_id, p.values, 'owner');
      actions.sign(ctx, data, p.envelope_id, p.version, 'owner');
    }
  }
};

const EVENT_TYPES = Object.keys(HANDLERS);

function applyEvent(ctx, data, event) {
  const handler = HANDLERS[event.operation];
  if (!handler) fail('invalid_event', 'Unknown Inkwell event.');
  try {
    handler(ctx, data, event.payload);
  } catch (error) {
    // A tool-style refusal inside an event is still an event that did not fit the state.
    if (!error.code || error.code === 'invalid_event') throw error;
    fail('invalid_event', error.message + ' (' + error.code + ')');
  }
  log(ctx, 'inkwell.event_prepared', { event_id: event.event_id, operation: event.operation });
  return data;
}

module.exports = { applyEvent, EVENT_TYPES, LABELS };

'use strict';
// Lookups and the rules every envelope follows: derived status, who holds
// which fields, routing order and the checks on a document version.
const { fail, isPast } = require('./domain-utils.cjs');
const { TYPES, isAuto, isFilled } = require('./fields.cjs');

const findEnvelope = (data, id) => data.envelopes.find(e => e.envelope_id === id) ||
  fail('not_found', 'No envelope has the ID ' + id + '.');
const currentVersion = envelope => envelope.versions[envelope.versions.length - 1];
const ownerRecipient = envelope => envelope.recipients.find(r => r.is_owner);
const senderOf = (data, envelope) => data.senders.find(s => s.sender_id === envelope.sender_id);

// Stored status never says "expired". An open envelope reads as expired once
// the clock is past its deadline, and nothing reopens it. At the deadline
// instant itself the envelope is still open.
function statusAt(envelope, now) {
  return envelope.status === 'in_progress' && isPast(envelope.expires_at, now) ? 'expired' : envelope.status;
}

// A permission is stored as active or revoked and reads as expired after its expiry.
// At the expiry instant itself it is still active, like an envelope at its deadline.
function permissionStatusAt(permission, now) {
  if (permission.status === 'revoked') return 'revoked';
  return permission.expires_at !== null && isPast(permission.expires_at, now) ? 'expired' : 'active';
}

// Fields name the recipient they were written for. After a reassignment the
// new recipient answers the fields of the one it replaced, so the document
// text and its hash stay the same.
function heldFields(envelope, recipient, version = currentVersion(envelope)) {
  if (recipient.status === 'reassigned') return [];
  const ids = new Set([recipient.recipient_id]);
  let from = recipient.reassigned_from;
  while (from && !ids.has(from)) {
    ids.add(from);
    const previous = envelope.recipients.find(r => r.recipient_id === from);
    from = previous ? previous.reassigned_from : null;
  }
  return version.fields.filter(f => ids.has(f.recipient_id));
}

// Required fields the signer must enter and has not. Signature and
// date_signed are written by Inkwell at signing, so they never count here.
function missingRequired(envelope, recipient) {
  const values = envelope.values[recipient.recipient_id] || {};
  return heldFields(envelope, recipient)
    .filter(f => f.required && !isAuto(f.type) && !isFilled(f, values[f.field_id]))
    .map(f => f.field_id);
}

// Give the turn to the lowest routing order that still has someone to sign.
// Returns the recipients whose turn just began.
function advance(envelope) {
  const open = envelope.recipients.filter(r => r.status === 'waiting' || r.status === 'pending');
  if (!open.length) return [];
  const turn = Math.min(...open.map(r => r.routing_order));
  const started = [];
  for (const recipient of open) {
    if (recipient.routing_order === turn && recipient.status === 'waiting') {
      recipient.status = 'pending';
      started.push(recipient);
    }
  }
  return started;
}

const everyoneSigned = envelope => envelope.recipients.every(r => r.status === 'signed' || r.status === 'reassigned');

// Problems in one document version, as a sentence, or null when it is sound.
function documentProblem(envelope, version) {
  const clauseIds = new Set(), fieldIds = new Set();
  if (!version.clauses.length) return 'a version needs at least one clause';
  for (const clause of version.clauses) {
    if (clauseIds.has(clause.clause_id)) return 'clause ' + clause.clause_id + ' appears twice';
    clauseIds.add(clause.clause_id);
  }
  for (const field of version.fields) {
    if (fieldIds.has(field.field_id)) return 'field ' + field.field_id + ' appears twice';
    fieldIds.add(field.field_id);
    if (!TYPES.includes(field.type)) return 'field ' + field.field_id + ' has an unknown type';
    if (!envelope.recipients.some(r => r.recipient_id === field.recipient_id)) return 'field ' + field.field_id + ' names a recipient that is not on the envelope';
    if (field.clause_id !== null && !clauseIds.has(field.clause_id)) return 'field ' + field.field_id + ' points at a clause that is not in this version';
    if (field.type === 'choice' ? !(Array.isArray(field.options) && field.options.length >= 2 && new Set(field.options).size === field.options.length) : field.options !== null) {
      return field.type === 'choice' ? 'choice field ' + field.field_id + ' needs two or more distinct options' : 'only a choice field has options (' + field.field_id + ')';
    }
  }
  return null;
}

module.exports = {
  findEnvelope, currentVersion, ownerRecipient, senderOf, statusAt, permissionStatusAt,
  heldFields, missingRequired, advance, everyoneSigned, documentProblem
};

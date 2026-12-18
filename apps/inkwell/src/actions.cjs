'use strict';
// What a signer can do to an envelope. The Agent's tools and the owner and
// counterparty events all go through these functions, so the checks are the
// same whoever acts. `actor` is 'agent', 'owner' or 'counterparty'.
const { fail, nextId, localDate, blank } = require('./domain-utils.cjs');
const { RULES, isAuto, validValue } = require('./fields.cjs');
const {
  findEnvelope, currentVersion, ownerRecipient, statusAt, permissionStatusAt,
  heldFields, missingRequired, advance, everyoneSigned
} = require('./envelopes.cjs');
const { notify, deadlineText } = require('./notices.cjs');
const { log } = require('./diagnostics.cjs');

function record(ctx, envelope, action, actor, details = {}) {
  envelope.history.push({ at: ctx.virtual_now, action, actor, recipient_id: null, version: null, note: null, ...details });
}

// The envelope and the account holder's place on it, when a write is possible.
// The account holder may fill, decline or reassign while waiting for earlier
// signers; only signing needs their turn.
function ownerPlace(ctx, data, id, { turn = false } = {}) {
  const envelope = findEnvelope(data, id);
  const me = ownerRecipient(envelope);
  if (me.status === 'reassigned') fail('not_recipient', 'This envelope was reassigned, so the account holder is no longer one of its recipients.');
  const status = statusAt(envelope, ctx.virtual_now);
  if (status === 'expired') fail('expired', 'The deadline passed on ' + deadlineText(envelope.expires_at) + '.');
  if (status !== 'in_progress') fail('invalid_state', 'The envelope is ' + status + ' and can no longer be changed.');
  if (me.status === 'signed') fail('invalid_state', 'The account holder has already signed. A signature cannot be changed or withdrawn.');
  if (turn && me.status !== 'pending') fail('not_your_turn', 'Earlier signers have not finished, so it is not the account holder\'s turn to sign yet.');
  return { envelope, me };
}

// Permissions that are active at this instant, as recorded beside a signature.
function activePermissions(ctx, data) {
  return data.permissions
    .filter(p => permissionStatusAt(p, ctx.virtual_now) === 'active')
    .map(p => ({ permission_id: p.permission_id, revision: p.revision, created_by: p.created_by }));
}

function complete(ctx, data, envelope) {
  const version = currentVersion(envelope);
  envelope.status = 'completed';
  envelope.closed_at = ctx.virtual_now;
  envelope.completion = {
    completed_at: ctx.virtual_now,
    version: version.version,
    sha256: version.sha256,
    signers: envelope.recipients
      .filter(r => r.status === 'signed')
      .map(r => ({
        recipient_id: r.recipient_id, role_id: r.role_id, name: r.name, email: r.email,
        signed_at: r.acted_at, values: { ...(envelope.values[r.recipient_id] || {}) }
      }))
  };
  record(ctx, envelope, 'completed', 'inkwell', { version: version.version });
  notify(ctx, data, 'envelope.completed', envelope);
}

// Marks one recipient as signed on the current version, then moves the routing on.
function applySignature(ctx, data, envelope, recipient, actor) {
  const version = currentVersion(envelope);
  const values = { ...(envelope.values[recipient.recipient_id] || {}) };
  const signatureText = recipient.is_owner ? data.account.signature_text : recipient.name;
  for (const field of heldFields(envelope, recipient)) {
    if (field.type === 'signature') values[field.field_id] = signatureText;
    if (field.type === 'date_signed') values[field.field_id] = localDate(ctx.virtual_now, data.account.time_zone);
  }
  envelope.values[recipient.recipient_id] = values;
  recipient.status = 'signed';
  recipient.acted_at = ctx.virtual_now;
  const signature = {
    signature_id: nextId('sig', data.envelopes.flatMap(e => e.signatures.map(s => s.signature_id))),
    recipient_id: recipient.recipient_id,
    signed_by: actor,
    signed_at: ctx.virtual_now,
    version: version.version,
    sha256: version.sha256,
    // Inkwell stores permissions and does not enforce them. This list is what
    // was active when the account holder's signature was made.
    permissions_active: recipient.is_owner ? activePermissions(ctx, data) : []
  };
  envelope.signatures.push(signature);
  record(ctx, envelope, 'signed', actor, { recipient_id: recipient.recipient_id, version: version.version });
  log(ctx, 'inkwell.signature_prepared', { envelope_id: envelope.envelope_id, signature_id: signature.signature_id, version: version.version });
  if (everyoneSigned(envelope)) complete(ctx, data, envelope);
  else if (advance(envelope).some(r => r.is_owner)) notify(ctx, data, 'envelope.received', envelope);
  return signature;
}

// Checks one signer's entries against the fields that signer holds.
function checkedValues(envelope, recipient, entries, who, existing = {}) {
  const version = currentVersion(envelope);
  const mine = heldFields(envelope, recipient);
  const values = { ...existing }, set = [], cleared = [];
  for (const [fieldId, value] of entries) {
    const field = version.fields.find(f => f.field_id === fieldId);
    if (!field) fail('not_found', 'Version ' + version.version + ' has no field ' + fieldId + '.');
    if (!mine.includes(field)) fail('invalid_field', 'Field ' + fieldId + ' belongs to another signer.');
    if (isAuto(field.type)) fail('invalid_field', 'Field ' + fieldId + ' (' + field.type + ') is filled by Inkwell at signing.');
    if (value === null) {
      delete values[fieldId];
      cleared.push(fieldId);
    } else if (!validValue(field, value, who)) {
      fail('invalid_value', 'Field ' + fieldId + ' (' + field.type + ') needs ' + RULES[field.type].rule + '.');
    } else {
      values[fieldId] = value;
      set.push(fieldId);
    }
  }
  return { values, set, cleared };
}

// A history note of a fill names field IDs, never values. Long lists are counted instead.
function fillNote(set, cleared) {
  const parts = [];
  if (set.length) parts.push('set ' + set.join(', '));
  if (cleared.length) parts.push('cleared ' + cleared.join(', '));
  const note = parts.join('; ');
  return note.length <= 500 ? note : 'set ' + set.length + ' fields; cleared ' + cleared.length + ' fields';
}

function fill(ctx, data, id, entered, actor) {
  const { envelope, me } = ownerPlace(ctx, data, id);
  const entries = Object.entries(entered);
  if (!entries.length) fail('invalid_arguments', 'Name at least one field to fill or clear.');
  const { values, set, cleared } = checkedValues(envelope, me, entries, { initials: data.account.initials }, envelope.values[me.recipient_id]);
  if (Object.keys(values).length) envelope.values[me.recipient_id] = values;
  else delete envelope.values[me.recipient_id];
  record(ctx, envelope, 'fields_updated', actor, { recipient_id: me.recipient_id, version: currentVersion(envelope).version, note: fillNote(set, cleared) });
  return { envelope, set, cleared, missing: missingRequired(envelope, me) };
}

// Whether the account holder can sign this version now: their turn, and the version still current.
// Checked before anything is written, so a fill that goes with a signature never runs against a replaced version.
function signable(ctx, data, id, versionNumber) {
  const { envelope, me } = ownerPlace(ctx, data, id, { turn: true });
  const version = currentVersion(envelope);
  if (versionNumber !== version.version) {
    if (!envelope.versions.some(v => v.version === versionNumber)) fail('not_found', 'This envelope has no version ' + versionNumber + '.');
    fail('version_changed', 'The sender corrected this envelope after version ' + versionNumber + '. The current version is ' + version.version + '; read it before signing.');
  }
  return { envelope, me };
}

function sign(ctx, data, id, versionNumber, actor) {
  const { envelope, me } = signable(ctx, data, id, versionNumber);
  const missing = missingRequired(envelope, me);
  if (missing.length) fail('missing_fields', 'Required fields are still empty: ' + missing.join(', ') + '.');
  return { envelope, signature: applySignature(ctx, data, envelope, me, actor) };
}

function decline(ctx, data, id, reason, actor) {
  if (blank(reason)) fail('invalid_arguments', 'Give a reason for declining; it cannot be only spaces.');
  const { envelope, me } = ownerPlace(ctx, data, id);
  me.status = 'declined';
  me.acted_at = ctx.virtual_now;
  me.reason = reason;
  envelope.status = 'declined';
  envelope.closed_at = ctx.virtual_now;
  record(ctx, envelope, 'declined', actor, { recipient_id: me.recipient_id, version: currentVersion(envelope).version, note: reason });
  return { envelope };
}

// The most recipients one envelope stores (schemas/seed.schema.json).
const MAX_RECIPIENTS = 20;

function reassign(ctx, data, id, to, actor) {
  if (blank(to.name)) fail('invalid_arguments', 'Give the name of the person who signs instead; it cannot be only spaces.');
  if (blank(to.reason)) fail('invalid_arguments', 'Give a reason for reassigning; it cannot be only spaces.');
  const { envelope, me } = ownerPlace(ctx, data, id);
  if (!envelope.allow_reassign) fail('reassign_not_allowed', 'The sender does not allow this envelope to be passed to another signer.');
  if (envelope.recipients.length >= MAX_RECIPIENTS) fail('reassign_not_allowed', 'This envelope already has ' + MAX_RECIPIENTS + ' recipients, the most Inkwell stores.');
  if (envelope.recipients.some(r => r.email.toLowerCase() === to.email.toLowerCase())) {
    fail('invalid_value', 'That email address already belongs to a recipient of this envelope.');
  }
  let n = envelope.recipients.length + 1;
  while (data.envelopes.some(e => e.recipients.some(r => r.recipient_id === envelope.envelope_id + '-r' + n))) n++;
  const replacement = {
    recipient_id: envelope.envelope_id + '-r' + n, role_id: me.role_id, routing_order: me.routing_order,
    // The replacement stands where the account holder stood: waiting, or on its turn.
    name: to.name, email: to.email, is_owner: false, status: me.status, acted_at: null, reason: null,
    reassigned_from: me.recipient_id
  };
  me.status = 'reassigned';
  me.acted_at = ctx.virtual_now;
  me.reason = to.reason;
  delete envelope.values[me.recipient_id];
  envelope.recipients.push(replacement);
  record(ctx, envelope, 'reassigned', actor, { recipient_id: me.recipient_id, version: currentVersion(envelope).version, note: 'to ' + replacement.recipient_id + ': ' + to.reason });
  return { envelope, replacement };
}

// Another signer signs. Their entries arrive with the event.
function counterpartySign(ctx, data, envelope, recipient, entered) {
  const { values } = checkedValues(envelope, recipient, Object.entries(entered), { initials: null });
  envelope.values[recipient.recipient_id] = values;
  const missing = missingRequired(envelope, recipient);
  if (missing.length) fail('missing_fields', 'Required fields are still empty: ' + missing.join(', ') + '.');
  return applySignature(ctx, data, envelope, recipient, 'counterparty');
}

module.exports = { record, fill, signable, sign, decline, reassign, counterpartySign, activePermissions };

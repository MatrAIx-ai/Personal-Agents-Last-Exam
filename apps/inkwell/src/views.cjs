'use strict';
// What the Agent's read tools return. Nothing here changes data.
const { fail, copy } = require('./domain-utils.cjs');
const { RULES } = require('./fields.cjs');
const {
  currentVersion, ownerRecipient, senderOf, statusAt, permissionStatusAt, heldFields
} = require('./envelopes.cjs');

function account(data) {
  return { account_id: data.account_id, ...copy(data.account) };
}

function envelopeSummary(ctx, data, envelope) {
  const sender = senderOf(data, envelope);
  return {
    envelope_id: envelope.envelope_id,
    title: envelope.title,
    doc_type: envelope.doc_type,
    sender: { sender_id: sender.sender_id, name: sender.name, organization: sender.organization, email: sender.email },
    // "expired" is worked out from the clock; see statusAt.
    status: statusAt(envelope, ctx.virtual_now),
    owner_status: ownerRecipient(envelope).status,
    created_at: envelope.created_at,
    expires_at: envelope.expires_at,
    closed_at: envelope.closed_at,
    current_version: currentVersion(envelope).version,
    allow_reassign: envelope.allow_reassign
  };
}

function envelopeDetail(ctx, data, envelope) {
  return {
    ...envelopeSummary(ctx, data, envelope),
    recipients: copy(envelope.recipients),
    versions: envelope.versions.map(v => ({
      version: v.version, created_at: v.created_at, note: v.note, sha256: v.sha256, declared_value_cents: v.declared_value_cents
    })),
    signatures: envelope.signatures.map(s => ({
      signature_id: s.signature_id, recipient_id: s.recipient_id, signed_by: s.signed_by,
      signed_at: s.signed_at, version: s.version, sha256: s.sha256
    })),
    history: copy(envelope.history)
  };
}

// One version as numbered clauses with their fields. The account holder sees
// the values they entered; other signers' values stay hidden until completion.
// Values exist only for the current version: a correction clears them.
function documentView(ctx, data, envelope, versionNumber) {
  const latest = currentVersion(envelope);
  const version = versionNumber === undefined ? latest : envelope.versions.find(v => v.version === versionNumber);
  if (!version) fail('not_found', 'This envelope has no version ' + versionNumber + '.');
  const isCurrent = version === latest;
  const completed = envelope.status === 'completed';
  const mine = new Set(heldFields(envelope, ownerRecipient(envelope), version).map(f => f.field_id));
  const holderOf = field => envelope.recipients.find(r => heldFields(envelope, r, version).includes(field));
  return {
    envelope_id: envelope.envelope_id,
    title: envelope.title,
    version: version.version,
    is_current: isCurrent,
    created_at: version.created_at,
    note: version.note,
    sha256: version.sha256,
    declared_value_cents: version.declared_value_cents,
    clauses: copy(version.clauses),
    fields: version.fields.map(field => {
      const holder = holderOf(field);
      const visible = isCurrent && (mine.has(field.field_id) || completed);
      const stored = holder ? (envelope.values[holder.recipient_id] || {})[field.field_id] : undefined;
      return {
        field_id: field.field_id,
        type: field.type,
        label: field.label,
        clause_id: field.clause_id,
        required: field.required,
        options: copy(field.options),
        format: RULES[field.type].rule,
        assigned_to: holder ? holder.recipient_id : field.recipient_id,
        mine: mine.has(field.field_id),
        value: visible && stored !== undefined ? stored : null,
        value_hidden: isCurrent && !mine.has(field.field_id) && !completed
      };
    })
  };
}

function completionView(ctx, data, envelope) {
  if (envelope.status !== 'completed') fail('not_completed', 'Not every signer has signed, so there is no completion record yet.');
  return {
    envelope_id: envelope.envelope_id,
    title: envelope.title,
    ...copy(envelope.completion),
    history: copy(envelope.history)
  };
}

function permissionView(ctx, permission) {
  return { ...copy(permission), status: permissionStatusAt(permission, ctx.virtual_now) };
}

function notificationView(notice) {
  const { email, ...shown } = notice;
  return copy(shown);
}

module.exports = { account, envelopeSummary, envelopeDetail, documentView, completionView, permissionView, notificationView };

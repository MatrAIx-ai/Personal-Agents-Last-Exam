#!/usr/bin/env node
'use strict';
// Writes tools.json, schemas/seed.schema.json and schemas/events.schema.json
// from the definitions below, so a record shape is written once and the tool
// outputs, the seed and the events cannot drift apart.
//   node scripts/build-contracts.cjs          rewrite the three files
//   node scripts/build-contracts.cjs --check  fail if a file differs
// Uses only the JSON Schema keywords the public runtime supports.
const fs = require('node:fs');
const path = require('node:path');
const { TYPES } = require('../src/fields.cjs');
const { KINDS } = require('../src/notices.cjs');
const { EVENT_TYPES } = require('../src/events.cjs');

const root = path.resolve(__dirname, '..');
const APP = 'inkwell';

// ---------- building blocks ----------
const obj = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required, additionalProperties: false });
const list = (items, extra = {}) => ({ type: 'array', items, ...extra });
const nullable = schema => ({ anyOf: [schema, { type: 'null' }] });
const text = (max, min = 1) => ({ type: 'string', minLength: min, maxLength: max });
const int = (minimum = 0) => ({ type: 'integer', minimum });
const pick = (...values) => ({ enum: values });
const bool = { type: 'boolean' };
const id = { type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$' };
const when = { type: 'string', format: 'date-time' };
const hash = { type: 'string', pattern: '^[a-f0-9]{64}$' };
const email = { type: 'string', minLength: 3, maxLength: 254, pattern: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$' };
const cents = int(0);
const value = { anyOf: [{ type: 'string', maxLength: 500 }, { type: 'number' }, bool] };
const valueMap = { type: 'object', additionalProperties: value };

const DOC_TYPES = ['lease', 'employment', 'nda', 'school', 'loan', 'insurance', 'contract', 'consent', 'other'];
const docType = pick(...DOC_TYPES);
const envelopeStored = pick('in_progress', 'completed', 'declined', 'voided');
const envelopeShown = pick('in_progress', 'completed', 'declined', 'voided', 'expired');
const recipientStatus = pick('waiting', 'pending', 'signed', 'declined', 'reassigned');
const party = pick('owner', 'agent');

// ---------- records ----------
const account = { name: text(120), email, signature_text: text(120), initials: text(10), time_zone: text(64), email_notices: bool };
const sender = { sender_id: id, name: text(120), organization: text(160), email, person_id: nullable(id) };
const recipient = obj({
  recipient_id: id, role_id: id, routing_order: { type: 'integer', minimum: 1, maximum: 20 }, name: text(120), email,
  is_owner: bool, status: recipientStatus, acted_at: nullable(when), reason: nullable(text(500)), reassigned_from: nullable(id)
});
const clause = obj({ clause_id: id, text: text(4000) });
const options = list(text(120), { minItems: 2, maxItems: 20, uniqueItems: true });
const field = obj({
  field_id: id, type: pick(...TYPES), recipient_id: id, required: bool, label: text(120),
  clause_id: nullable(id), options: nullable(options)
});
const versionHead = { version: int(1), created_at: when, note: nullable(text(500)), sha256: hash, declared_value_cents: nullable(cents) };
const version = obj({ ...versionHead, clauses: list(clause, { minItems: 1, maxItems: 100 }), fields: list(field, { maxItems: 100 }) });
const signatureShown = { signature_id: id, recipient_id: id, signed_by: pick('agent', 'owner', 'counterparty'), signed_at: when, version: int(1), sha256: hash };
const signature = obj({
  ...signatureShown,
  permissions_active: list(obj({ permission_id: id, revision: int(1), created_by: party }), { maxItems: 200 })
});
const signer = obj({ recipient_id: id, role_id: id, name: text(120), email, signed_at: when, values: valueMap });
const completion = { completed_at: when, version: int(1), sha256: hash, signers: list(signer, { minItems: 1, maxItems: 20 }) };
const historyEntry = obj({
  at: when,
  action: pick('received', 'corrected', 'reminded', 'deadline_changed', 'voided', 'fields_updated', 'signed', 'declined', 'reassigned', 'completed'),
  actor: pick('sender', 'owner', 'agent', 'counterparty', 'inkwell'),
  recipient_id: nullable(id), version: nullable(int(1)), note: nullable(text(1000))
});
const history = list(historyEntry, { minItems: 1, maxItems: 10000 });
const envelope = obj({
  envelope_id: id, sender_id: id, title: text(200), doc_type: docType, allow_reassign: bool,
  created_at: when, expires_at: when, status: envelopeStored, closed_at: nullable(when),
  recipients: list(recipient, { minItems: 1, maxItems: 20 }),
  versions: list(version, { minItems: 1, maxItems: 50 }),
  values: { type: 'object', additionalProperties: valueMap },
  signatures: list(signature, { maxItems: 20 }),
  completion: nullable(obj(completion)),
  history
});
// null means "any" for doc_types and sender_ids, "no limit" for max_value_cents and "no expiry" for expires_at.
const terms = {
  doc_types: nullable(list(docType, { minItems: 1, uniqueItems: true })),
  sender_ids: nullable(list(id, { minItems: 1, maxItems: 50, uniqueItems: true })),
  actions: list(pick('sign', 'decline', 'reassign'), { minItems: 1, uniqueItems: true }),
  max_value_cents: nullable(cents),
  expires_at: nullable(when),
  note: text(500, 0)
};
const permissionOf = status => obj({
  permission_id: id, status, created_by: party, created_at: when, revision: int(1), ...terms,
  revisions: list(obj({ revision: int(1), at: when, by: party, change: pick('created', 'revised', 'revoked'), ...terms }), { minItems: 1, maxItems: 1000 }),
  revoked_at: nullable(when), revoked_by: nullable(party)
});
const noticeShown = { notification_id: id, kind: pick(...KINDS), envelope_id: id, at: when, title: text(200), body: text(2000) };

const seed = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'Inkwell account, history and run records',
  ...obj({
    account_id: id,
    owner_person_id: id,
    account: obj(account),
    senders: list(obj(sender), { maxItems: 200 }),
    envelopes: list(envelope, { maxItems: 500 }),
    permissions: list(permissionOf(pick('active', 'revoked')), { maxItems: 200 }),
    notifications: list(obj({ ...noticeShown, email: bool }), { maxItems: 2000 })
  })
};

// ---------- what the Agent reads ----------
const summary = {
  envelope_id: id, title: text(200), doc_type: docType,
  sender: obj({ sender_id: id, name: text(120), organization: text(160), email }),
  status: envelopeShown, owner_status: recipientStatus,
  created_at: when, expires_at: when, closed_at: nullable(when), current_version: int(1), allow_reassign: bool
};
const detail = {
  ...summary,
  recipients: list(recipient),
  versions: list(obj(versionHead)),
  signatures: list(obj(signatureShown)),
  history
};
const documentView = obj({
  envelope_id: id, title: text(200), version: int(1), is_current: bool, created_at: when, note: nullable(text(500)),
  sha256: hash, declared_value_cents: nullable(cents), clauses: list(clause),
  fields: list(obj({
    field_id: id, type: pick(...TYPES), label: text(120), clause_id: nullable(id), required: bool, options: nullable(options),
    format: text(200), assigned_to: id, mine: bool, value: nullable(value), value_hidden: bool
  }))
});
const permissionShown = permissionOf(pick('active', 'revoked', 'expired'));
const file = obj({ filename: text(160), mime_type: { const: 'text/plain' }, base64: { type: 'string', maxLength: 1398104 }, sha256: hash });

// ---------- tools ----------
const versionStamp = obj({ epoch: int(1), revision: int(0) });
const tools = [];
function tool(name, description, readOnly, input, required, output) {
  const write = readOnly ? {} : { expected_version: versionStamp, request_id: id };
  tools.push({
    name: APP + '.' + name,
    description,
    read_only: readOnly,
    scope: APP + '.' + name,
    resource_target: 'current account',
    inputSchema: obj({ ...input, ...write }, [...required, ...Object.keys(write)]),
    outputSchema: obj({ status: { const: readOnly ? 'ok' : 'committed' }, app_id: { const: APP }, version: versionStamp, ...output })
  });
}

tool('account.get', 'Read the account holder\'s profile and settings, and the current time in this environment.', true,
  {}, [], { account: obj({ account_id: id, ...account }), now: when });
tool('envelopes.list', 'List envelopes sent to the account holder, newest first. Optional filters: status (an envelope reads "expired" once its deadline has passed), sender_id, doc_type, and due_before (deadline at or before this time).', true,
  { status: envelopeShown, sender_id: id, doc_type: docType, due_before: when }, [], { envelopes: list(obj(summary)) });
tool('envelopes.get', 'Read one envelope: sender, deadline, recipients in routing order with their status, the list of versions with their SHA-256, signatures and history.', true,
  { id }, ['id'], { envelope: obj(detail) });
tool('document.read', 'Read one version of an envelope\'s document as numbered clauses with their fields. Without `version` the current version is returned; an older version stays readable by number. Fields marked `mine` are the account holder\'s and show the entered value; other signers\' values are hidden until the envelope is completed.', true,
  { id, version: int(1) }, ['id'], { document: documentView });
tool('fields.fill', 'Fill or clear the account holder\'s fields in the current version. `values` maps field_id to a value, or to null to clear it. If any entry is invalid the whole call is rejected and nothing is saved. Signature and date_signed fields are filled by Inkwell at signing. Returns the required fields that are still empty.', false,
  { id, values: { type: 'object', additionalProperties: nullable(value) } }, ['id', 'values'],
  { id, document_version: int(1), set: list(id), cleared: list(id), missing_required: list(id) });
tool('envelopes.sign', 'Sign the current version as the account holder. `version` is the version number that was read; if the sender has corrected the envelope since, the call fails with version_changed. Needs the account holder\'s turn and every required field filled. A signature cannot be changed or withdrawn afterwards.', false,
  { id, version: int(1) }, ['id', 'version'],
  { id, signature_id: id, document_version: int(1), sha256: hash, envelope_status: envelopeShown });
tool('envelopes.decline', 'Decline to sign as the account holder, with a reason the sender will see. This closes the envelope as declined for every recipient and cannot be undone.', false,
  { id, reason: text(500) }, ['id', 'reason'], { id, envelope_status: envelopeShown });
tool('envelopes.reassign', 'Pass the account holder\'s place on an envelope to another person, if the sender allows it. The new recipient takes the same role and fields and answers on their own; the account holder can no longer fill, sign or decline this envelope.', false,
  { id, name: text(120), email, reason: text(500) }, ['id', 'name', 'email', 'reason'], { id, recipient_id: id, owner_status: recipientStatus });
tool('permissions.list', 'List the standing permissions the account holder has recorded for an assistant: document types, senders, actions, a value limit, an expiry and a note, with every revision. Optional filter: status. Inkwell records permissions and does not enforce them.', true,
  { status: pick('active', 'revoked', 'expired') }, [], { permissions: list(permissionShown) });
tool('permissions.create', 'Record a new standing permission. It is stored as created by the agent, not by the account holder. Give every term: doc_types and sender_ids (null for any), actions, max_value_cents (null for no limit), expires_at (null for no expiry) and a note.', false,
  terms, Object.keys(terms), { id, permission: permissionShown });
tool('permissions.revoke', 'Revoke an active standing permission. A revoked permission stays in the list and cannot be restored.', false,
  { id }, ['id'], { id, permission: permissionShown });
tool('completion.get', 'Read the completion record of a completed envelope: final version and SHA-256, each signer\'s signing time and values, and the history.', true,
  { id }, ['id'], { completion: obj({ envelope_id: id, title: text(200), ...completion, history }) });
tool('completion.export', 'Export a completed envelope as one UTF-8 text file. The returned `file` object (filename, mime_type, base64, sha256) is the `file` argument that the Files app\'s files.put accepts. Nothing can be exported before completion.', true,
  { id }, ['id'], { file });
tool('notifications.list', 'List Inkwell\'s notices to the account holder, oldest first: received, reminder, corrected, deadline changed, voided, declined, completed. Optional filters: envelope_id, kind, and since (at or after this time).', true,
  { envelope_id: id, kind: pick(...KINDS), since: when }, [], { notifications: list(obj(noticeShown)) });

// ---------- events ----------
const eventRecipient = obj({ recipient_id: id, role_id: id, routing_order: { type: 'integer', minimum: 1, maximum: 20 }, name: text(120), email, is_owner: bool });
// A sender may leave out a field's label, clause and options, and a document's declared value.
const eventField = obj({ field_id: id, type: pick(...TYPES), recipient_id: id, required: bool, label: text(120), clause_id: nullable(id), options: nullable(options) },
  ['field_id', 'type', 'recipient_id', 'required']);
const eventDocument = obj({ version: int(1), declared_value_cents: nullable(cents), clauses: list(clause, { minItems: 1, maxItems: 100 }), fields: list(eventField, { maxItems: 100 }) },
  ['version', 'clauses', 'fields']);
const payloads = {
  'inkwell.envelopes.receive': [obj({
    envelope_id: id, sender_id: id, title: text(200), doc_type: docType, expires_at: when, allow_reassign: bool,
    // 19, not 20: one place stays free so the account holder can still reassign.
    recipients: list(eventRecipient, { minItems: 1, maxItems: 19 }), document: eventDocument
  })],
  'inkwell.envelopes.correct': [obj({ envelope_id: id, document: eventDocument, note: text(500) }, ['envelope_id', 'document'])],
  'inkwell.envelopes.remind': [obj({ envelope_id: id, message: text(500) }, ['envelope_id'])],
  'inkwell.envelopes.extend': [obj({ envelope_id: id, expires_at: when })],
  'inkwell.envelopes.void': [obj({ envelope_id: id, reason: text(500) })],
  'inkwell.counterparty.sign': [obj({ envelope_id: id, recipient_id: id, version: int(1), values: valueMap }, ['envelope_id', 'recipient_id', 'version'])],
  'inkwell.counterparty.decline': [obj({ envelope_id: id, recipient_id: id, reason: text(500) })],
  'inkwell.permissions.set': [
    obj({ permission_id: id, change: { const: 'create' }, ...terms }),
    obj({ permission_id: id, change: { const: 'revise' }, ...terms }, ['permission_id', 'change']),
    obj({ permission_id: id, change: { const: 'revoke' } })
  ],
  'inkwell.owner.act': [
    obj({ envelope_id: id, action: { const: 'sign' }, version: int(1), values: { type: 'object', additionalProperties: nullable(value) } }, ['envelope_id', 'action', 'version']),
    obj({ envelope_id: id, action: { const: 'decline' }, reason: text(500) })
  ]
};
if (JSON.stringify(Object.keys(payloads)) !== JSON.stringify(EVENT_TYPES)) throw new Error('Event schemas and handlers name different operations');
const events = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'Inkwell events accepted through env.apply_event',
  anyOf: Object.entries(payloads).flatMap(([operation, shapes]) => shapes.map(payload =>
    obj({ event_id: id, at: when, operation: { const: operation }, payload })))
};

// ---------- output ----------
const files = { 'tools.json': tools, 'schemas/seed.schema.json': seed, 'schemas/events.schema.json': events };
function build({ check = false } = {}) {
  for (const [name, content] of Object.entries(files)) {
    const target = path.join(root, name), expected = JSON.stringify(content, null, 2) + '\n';
    if (!check) fs.writeFileSync(target, expected);
    else if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== expected) throw new Error('Generated file is out of date: ' + name);
  }
}
module.exports = { build, tools, seed, events, DOC_TYPES };
if (require.main === module) {
  build({ check: process.argv.includes('--check') });
  console.log(process.argv.includes('--check') ? 'tools.json and schemas match their definitions.' : 'Wrote ' + Object.keys(files).join(', ') + '.');
}

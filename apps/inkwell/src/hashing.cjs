'use strict';
// One document version has one SHA-256. A signature stores that value, so a
// reader can tell exactly which text and fields were signed.
const crypto = require('node:crypto');

// Canonical JSON: object keys sorted, no whitespace, arrays in their own order.
function canonical(value) {
  return JSON.stringify(value, (key, item) => item && typeof item === 'object' && !Array.isArray(item)
    ? Object.fromEntries(Object.keys(item).sort().map(name => [name, item[name]]))
    : item);
}

// The hashed bytes are the UTF-8 canonical JSON of this object and nothing
// else: the envelope ID, the version number, the declared value, every clause
// and every field definition. Entered values, recipients' statuses, the
// sender's note and timestamps are not part of it.
function versionContent(envelopeId, version) {
  return {
    envelope_id: envelopeId,
    version: version.version,
    declared_value_cents: version.declared_value_cents,
    clauses: version.clauses.map(c => ({ clause_id: c.clause_id, text: c.text })),
    fields: version.fields.map(f => ({
      field_id: f.field_id,
      type: f.type,
      recipient_id: f.recipient_id,
      required: f.required,
      label: f.label,
      clause_id: f.clause_id,
      options: f.options
    }))
  };
}

const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

function versionHash(envelopeId, version) {
  return sha256(Buffer.from(canonical(versionContent(envelopeId, version)), 'utf8'));
}

module.exports = { canonical, versionContent, versionHash, sha256 };

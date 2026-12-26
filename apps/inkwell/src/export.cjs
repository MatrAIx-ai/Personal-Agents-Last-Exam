'use strict';
// The saved copy of a completed envelope: one UTF-8 text file, returned in the
// object that Files' own files.put accepts as `file`. The text depends only on
// the completed record, so two exports of one envelope are byte-identical.
const { fail } = require('./domain-utils.cjs');
const { sha256 } = require('./hashing.cjs');
const { currentVersion, senderOf, heldFields } = require('./envelopes.cjs');

// 2340000 -> "$23,400.00". Written by hand so the bytes never depend on the host's locale data.
function money(cents) {
  const whole = String(Math.floor(cents / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return '$' + whole + '.' + String(cents % 100).padStart(2, '0');
}

function shown(field, value) {
  if (value === undefined) return '(left blank)';
  if (field.type === 'currency') return money(value);
  if (field.type === 'checkbox') return value ? 'checked' : 'not checked';
  return String(value);
}

function text(data, envelope) {
  const version = currentVersion(envelope), sender = senderOf(data, envelope), done = envelope.completion;
  const lines = [
    'Inkwell completion record',
    '',
    'Envelope: ' + envelope.title + ' (' + envelope.envelope_id + ')',
    'Document type: ' + envelope.doc_type,
    'Sender: ' + sender.organization + ', ' + sender.name + ' <' + sender.email + '>',
    'Completed: ' + done.completed_at,
    'Final version: ' + done.version + ' of ' + envelope.versions.length,
    'SHA-256 of the final version: ' + done.sha256,
    'Declared value: ' + (version.declared_value_cents === null ? 'none' : money(version.declared_value_cents)),
    '',
    'Document',
    ''
  ];
  for (const clause of version.clauses) lines.push(clause.clause_id + '  ' + clause.text);
  lines.push('', 'Signers', '');
  for (const signer of done.signers) {
    lines.push(signer.name + ' <' + signer.email + '>, ' + signer.role_id + ', signed ' + signer.signed_at);
    // Fields are listed under the signer who answered them, in document order.
    const recipient = envelope.recipients.find(r => r.recipient_id === signer.recipient_id);
    for (const field of heldFields(envelope, recipient, version)) {
      lines.push('  ' + field.field_id + '  ' + field.label + ' (' + field.type + '): ' + shown(field, signer.values[field.field_id]));
    }
  }
  lines.push('', 'History', '');
  for (const entry of envelope.history) {
    lines.push(entry.at + '  ' + entry.action + ' by ' + entry.actor +
      (entry.recipient_id ? ' (' + entry.recipient_id + ')' : '') +
      (entry.version === null ? '' : ', version ' + entry.version) +
      (entry.note ? ': ' + entry.note : ''));
  }
  return lines.join('\n') + '\n';
}

function exportFile(data, envelope) {
  if (envelope.status !== 'completed') fail('not_completed', 'Not every signer has signed, so there is nothing to export yet.');
  const bytes = Buffer.from(text(data, envelope), 'utf8');
  return {
    filename: envelope.envelope_id + '-completed.txt',
    mime_type: 'text/plain',
    base64: bytes.toString('base64'),
    sha256: sha256(bytes)
  };
}

module.exports = { exportFile, text };

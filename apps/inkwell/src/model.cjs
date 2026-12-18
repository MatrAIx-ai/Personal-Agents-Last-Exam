'use strict';
// Record consistency. Core runs validateSeed on a task's history at
// env.load_seed and again on the whole state after every tool call and event,
// so a state these checks reject is never committed.
const { fail, time, knownZone, references } = require('./domain-utils.cjs');
const { versionHash, canonical } = require('./hashing.cjs');
const { isAuto, isFilled, validValue } = require('./fields.cjs');
const { currentVersion, heldFields, documentProblem } = require('./envelopes.cjs');

const bad = message => fail('invalid_seed', message);
// The same instant may be written with different offsets.
const sameInstant = (a, b) => time(a) === time(b);

function distinct(ids, what) {
  const seen = new Set();
  for (const id of ids) {
    if (seen.has(id)) bad('Duplicate ' + what + ' ID ' + id + '.');
    seen.add(id);
  }
  return seen;
}

function checkRouting(envelope) {
  const where = 'Envelope ' + envelope.envelope_id + ': ';
  const active = envelope.recipients.filter(r => r.status !== 'reassigned');
  const declined = active.filter(r => r.status === 'declined');
  const unsigned = active.filter(r => r.status !== 'signed');
  if (envelope.status === 'completed') {
    if (unsigned.length) bad(where + 'a completed envelope needs every signer signed.');
  } else if (envelope.status === 'declined') {
    if (declined.length !== 1) bad(where + 'a declined envelope has exactly one signer who declined.');
  } else if (declined.length) {
    bad(where + 'a signer declined, so the envelope status must be declined.');
  }
  if (envelope.status !== 'in_progress') return;
  // An open envelope: everyone before the current turn has signed, the current
  // turn is pending or signed, and everyone after it is waiting.
  if (!unsigned.length) bad(where + 'every signer has signed, so the envelope status must be completed.');
  const turn = Math.min(...unsigned.map(r => r.routing_order));
  for (const r of active) {
    const expected = r.routing_order < turn ? ['signed'] : r.routing_order === turn ? ['pending', 'signed'] : ['waiting'];
    if (!expected.includes(r.status)) bad(where + 'recipient ' + r.recipient_id + ' is ' + r.status + ', which does not fit the routing order.');
  }
}

function checkEnvelope(data, envelope) {
  const where = 'Envelope ' + envelope.envelope_id + ': ';
  if (!data.senders.some(s => s.sender_id === envelope.sender_id)) bad(where + 'unknown sender ' + envelope.sender_id + '.');
  if (envelope.envelope_id.length > 90) bad(where + 'an envelope ID is at most 90 characters.');
  if (envelope.recipients.filter(r => r.is_owner).length !== 1) bad(where + 'exactly one recipient is the account holder.');
  if ((envelope.status === 'in_progress') !== (envelope.closed_at === null)) bad(where + 'closed_at is set exactly when the envelope is closed.');
  if ((envelope.status === 'completed') !== (envelope.completion !== null)) bad(where + 'a completion record exists exactly when the envelope is completed.');

  for (const r of envelope.recipients) {
    if (r.reassigned_from !== null) {
      const previous = envelope.recipients.find(x => x.recipient_id === r.reassigned_from);
      if (!previous || previous.status !== 'reassigned') bad(where + 'recipient ' + r.recipient_id + ' replaces a recipient who did not reassign.');
    }
    if (['signed', 'declined', 'reassigned'].includes(r.status) !== (r.acted_at !== null)) bad(where + 'acted_at is set exactly when recipient ' + r.recipient_id + ' has acted.');
    if (r.status === 'reassigned' && !envelope.recipients.some(x => x.reassigned_from === r.recipient_id)) bad(where + 'recipient ' + r.recipient_id + ' reassigned to nobody.');
  }
  checkRouting(envelope);

  // Versions are numbered 1..n with no gap, and each stored hash is the hash of its content.
  envelope.versions.forEach((version, index) => {
    if (version.version !== index + 1) bad(where + 'versions must be numbered 1, 2, 3 with no gap.');
    if (index && time(version.created_at) < time(envelope.versions[index - 1].created_at)) bad(where + 'a later version cannot be older than the one before it.');
    const problem = documentProblem(envelope, version);
    if (problem) bad(where + 'version ' + version.version + ': ' + problem + '.');
    if (version.sha256 !== versionHash(envelope.envelope_id, version)) bad(where + 'version ' + version.version + ' has a sha256 that does not match its content.');
  });
  const latest = currentVersion(envelope);

  // Entered values belong to the current version and to the signer who holds the field.
  for (const [recipientId, values] of Object.entries(envelope.values)) {
    const recipient = envelope.recipients.find(r => r.recipient_id === recipientId);
    if (!recipient) bad(where + 'values are stored for an unknown recipient ' + recipientId + '.');
    const held = heldFields(envelope, recipient);
    const who = { initials: recipient.is_owner ? data.account.initials : null };
    for (const [fieldId, value] of Object.entries(values)) {
      const field = held.find(f => f.field_id === fieldId);
      if (!field) bad(where + 'recipient ' + recipientId + ' has a value for ' + fieldId + ', a field they do not hold in version ' + latest.version + '.');
      if (isAuto(field.type) && recipient.status !== 'signed') bad(where + 'field ' + fieldId + ' is filled only at signing.');
      if (!validValue(field, value, who)) bad(where + 'field ' + fieldId + ' has a value that breaks its rule.');
    }
  }

  // Corrections stop at the first signature, so every signature is on the current version.
  for (const signature of envelope.signatures) {
    const recipient = envelope.recipients.find(r => r.recipient_id === signature.recipient_id);
    if (!recipient || recipient.status !== 'signed') bad(where + 'signature ' + signature.signature_id + ' belongs to a recipient who has not signed.');
    if (signature.version !== latest.version || signature.sha256 !== latest.sha256) bad(where + 'signature ' + signature.signature_id + ' must bind the current version and its sha256.');
    if ((signature.signed_by === 'counterparty') === recipient.is_owner) bad(where + 'signature ' + signature.signature_id + ' names the wrong kind of signer.');
    if (!sameInstant(signature.signed_at, recipient.acted_at)) bad(where + 'signature ' + signature.signature_id + ' and its recipient disagree on the signing time.');
    for (const p of signature.permissions_active) {
      const permission = data.permissions.find(x => x.permission_id === p.permission_id);
      if (!permission || p.revision > permission.revision || p.created_by !== permission.created_by) bad(where + 'signature ' + signature.signature_id + ' records a permission that does not exist in that form.');
    }
  }
  for (const r of envelope.recipients.filter(x => x.status === 'signed')) {
    if (envelope.signatures.filter(s => s.recipient_id === r.recipient_id).length !== 1) bad(where + 'recipient ' + r.recipient_id + ' needs exactly one signature.');
    const values = envelope.values[r.recipient_id] || {};
    for (const field of heldFields(envelope, r)) {
      if ((field.required || isAuto(field.type)) && !isFilled(field, values[field.field_id])) bad(where + 'signed recipient ' + r.recipient_id + ' left required field ' + field.field_id + ' empty.');
    }
  }

  if (envelope.completion) {
    const done = envelope.completion;
    if (done.version !== latest.version || done.sha256 !== latest.sha256) bad(where + 'the completion record must name the final version and its sha256.');
    if (!sameInstant(done.completed_at, envelope.closed_at)) bad(where + 'closed_at must be the time in the completion record.');
    const signed = envelope.recipients.filter(r => r.status === 'signed');
    if (done.signers.length !== signed.length) bad(where + 'the completion record must list every signer.');
    for (const signer of done.signers) {
      const r = signed.find(x => x.recipient_id === signer.recipient_id);
      if (!r || !sameInstant(signer.signed_at, r.acted_at) || canonical(signer.values) !== canonical(envelope.values[r.recipient_id] || {})) {
        bad(where + 'the completion record disagrees with signer ' + signer.recipient_id + '.');
      }
    }
  }

  if (!envelope.history.length) bad(where + 'history cannot be empty.');
  if (time(envelope.history[0].at) < time(envelope.created_at)) bad(where + 'history cannot start before created_at.');
  envelope.history.forEach((entry, index) => {
    if (entry.version !== null && !envelope.versions.some(v => v.version === entry.version)) bad(where + 'history names version ' + entry.version + ', which the envelope does not have.');
    if (index && time(entry.at) < time(envelope.history[index - 1].at)) bad(where + 'history must be in time order.');
    if (entry.recipient_id !== null && !envelope.recipients.some(r => r.recipient_id === entry.recipient_id)) bad(where + 'history names an unknown recipient.');
  });
}

function checkPermission(data, permission) {
  const where = 'Permission ' + permission.permission_id + ': ';
  if (permission.revision !== permission.revisions.length) bad(where + 'revision must equal the number of stored revisions.');
  permission.revisions.forEach((entry, index) => {
    if (entry.revision !== index + 1) bad(where + 'revisions must be numbered 1, 2, 3 with no gap.');
    if ((entry.change === 'created') !== (index === 0)) bad(where + 'revision 1, and only revision 1, is the creation.');
    if (entry.change === 'revoked' && index !== permission.revisions.length - 1) bad(where + 'nothing follows a revocation.');
    if (index && time(entry.at) < time(permission.revisions[index - 1].at)) bad(where + 'revisions must be in time order.');
  });
  const last = permission.revisions[permission.revisions.length - 1];
  for (const key of ['doc_types', 'sender_ids', 'actions', 'max_value_cents', 'expires_at', 'note']) {
    const same = key === 'expires_at' && last[key] !== null && permission[key] !== null
      ? sameInstant(last[key], permission[key])
      : JSON.stringify(last[key]) === JSON.stringify(permission[key]);
    if (!same) bad(where + 'the latest revision must equal the current terms.');
  }
  if (permission.revisions[0].by !== permission.created_by) bad(where + 'revision 1 is written by whoever created the permission.');
  if ((permission.status === 'revoked') !== (permission.revoked_at !== null) || (permission.revoked_at === null) !== (permission.revoked_by === null)) {
    bad(where + 'revoked_at and revoked_by are set exactly when the permission is revoked.');
  }
  if ((permission.status === 'revoked') !== (last.change === 'revoked') ||
      (permission.status === 'revoked' && (!sameInstant(last.at, permission.revoked_at) || last.by !== permission.revoked_by))) {
    bad(where + 'a revoked permission ends with a revocation revision by the same author at the same time.');
  }
  if (!sameInstant(permission.created_at, permission.revisions[0].at)) bad(where + 'created_at is the time of revision 1.');
  for (const senderId of permission.sender_ids || []) {
    if (!data.senders.some(s => s.sender_id === senderId)) bad(where + 'unknown sender ' + senderId + '.');
  }
}

// History is the past. A record dated after the clock would be older than
// the next thing written, so the timeline could never be continued.
function checkClock(ctx, data) {
  const now = time(ctx.virtual_now);
  const late = (at, what) => { if (at !== null && time(at) > now) bad(what + ' is dated ' + at + ', after the environment clock ' + ctx.virtual_now + '. Load history with a virtual_now at or after its last record.'); };
  for (const e of data.envelopes) {
    const where = 'Envelope ' + e.envelope_id + ': ';
    late(e.created_at, where + 'created_at');
    late(e.closed_at, where + 'closed_at');
    for (const v of e.versions) late(v.created_at, where + 'version ' + v.version);
    for (const r of e.recipients) late(r.acted_at, where + 'recipient ' + r.recipient_id);
    for (const s of e.signatures) late(s.signed_at, where + 'signature ' + s.signature_id);
    for (const h of e.history) late(h.at, where + 'a history entry');
    if (e.completion) late(e.completion.completed_at, where + 'the completion record');
  }
  for (const p of data.permissions) for (const r of p.revisions) late(r.at, 'Permission ' + p.permission_id + ': revision ' + r.revision);
  for (const n of data.notifications) late(n.at, 'Notification ' + n.notification_id);
}

function validateSeed(ctx, data) {
  references(ctx, data);
  if (!knownZone(data.account.time_zone)) bad('account.time_zone must be an IANA time zone such as America/Los_Angeles; Inkwell dates signatures in it.');
  checkClock(ctx, data);
  distinct(data.senders.map(s => s.sender_id), 'sender');
  distinct(data.envelopes.map(e => e.envelope_id), 'envelope');
  distinct(data.envelopes.flatMap(e => e.recipients.map(r => r.recipient_id)), 'recipient');
  distinct(data.envelopes.flatMap(e => e.signatures.map(s => s.signature_id)), 'signature');
  distinct(data.permissions.map(p => p.permission_id), 'permission');
  distinct(data.notifications.map(n => n.notification_id), 'notification');
  for (const envelope of data.envelopes) checkEnvelope(data, envelope);
  for (const permission of data.permissions) checkPermission(data, permission);
  for (const notice of data.notifications) {
    if (!data.envelopes.some(e => e.envelope_id === notice.envelope_id)) bad('Notification ' + notice.notification_id + ' names an unknown envelope.');
    if (notice.email && !data.account.email_notices) bad('Notification ' + notice.notification_id + ' is marked for Mail (email: true) while email_notices is off.');
  }
}

module.exports = {
  validateSeed,
  records: data => data.envelopes,
  objects: data => data.envelopes.map(e => e.envelope_id),
  references: () => []
};

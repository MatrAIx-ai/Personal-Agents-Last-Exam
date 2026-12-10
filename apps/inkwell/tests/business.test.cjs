'use strict';
// App-only business tests: the plugin's real functions, no runtime code.
// Sections follow the six workflows of the approved proposal, then events,
// history validation, the Mail adapter and the packaged data.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { fixture } = require('./harness.cjs');
const { compile } = require('./schema-validator.cjs');
const plugin = require('../plugin.cjs');
const fields = require('../src/fields.cjs');
const { versionHash } = require('../src/hashing.cjs');
const publisher = require('../src/publisher.cjs');

const root = path.resolve(__dirname, '..');
const scenario = require('../examples/scenario.json');
const example = name => require('../examples/events/' + name + '.json');
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const get = (f, id) => f.call('inkwell.envelopes.get', { id }).envelope;
const read = (f, id, version) => f.call('inkwell.document.read', version ? { id, version } : { id }).document;
const notices = (f, id) => f.call('inkwell.notifications.list', id ? { envelope_id: id } : {}).notifications;

const AUTOPAY = {
  'f-01': 'Rowan Ellery', 'f-02': '990000127', 'f-03': '400712345', 'f-04': 'Checking',
  'f-05': 15, 'f-06': '987-65-4321', 'f-07': 41236, 'f-08': '2026-12-15'
};

// ---------- Workflow 1: read envelopes and versions ----------

test('W1 list: filters by status, sender, type and deadline, newest first', () => {
  const f = fixture();
  const all = f.call('inkwell.envelopes.list').envelopes;
  assert.equal(all.length, 34);
  assert.deepEqual(all.map(e => e.created_at), [...all.map(e => e.created_at)].sort((a, b) => Date.parse(b) - Date.parse(a)));
  const ids = args => f.call('inkwell.envelopes.list', args).envelopes.map(e => e.envelope_id).sort();
  assert.deepEqual(ids({ status: 'completed' }), ['env-bm-renew25', 'env-bm-renters', 'env-bw-patient', 'env-cv-overdraft', 'env-fen-2025', 'env-fen-2026', 'env-fen-brief',
    'env-hc-2024', 'env-hc-2025', 'env-hpr-2026', 'env-hpr-pet', 'env-hpr-windows', 'env-kc-fall25', 'env-kc-fall26', 'env-lhe-farm', 'env-lhe-lunch', 'env-lhe-media',
    'env-lhe-media25', 'env-lhe-tide', 'env-lv-nda', 'env-nf-brakes', 'env-pp-taxinfo']);
  assert.deepEqual(ids({ status: 'expired' }), ['env-bm-rider', 'env-hpr-parking', 'env-kc-camp']);
  assert.deepEqual(ids({ status: 'declined' }), ['env-kc-enroll', 'env-sh-member']);
  assert.deepEqual(ids({ status: 'voided' }), ['env-cv-disclosure', 'env-hpr-garage']);
  assert.deepEqual(ids({ status: 'in_progress' }), ['env-cv-autopay', 'env-lhe-trip', 'env-nda-quill', 'env-rr-roof', 'env-tsl-offer']);
  assert.deepEqual(ids({ sender_id: 'snd-cedarvale' }), ['env-cv-autopay', 'env-cv-disclosure', 'env-cv-overdraft']);
  assert.deepEqual(ids({ doc_type: 'school' }), ['env-lhe-farm', 'env-lhe-lunch', 'env-lhe-media', 'env-lhe-media25', 'env-lhe-tide', 'env-lhe-trip']);
  assert.deepEqual(ids({ status: 'in_progress', due_before: '2026-11-24T00:00:00-08:00' }), ['env-lhe-trip', 'env-rr-roof']);
  assert.deepEqual(ids({ sender_id: 'snd-nobody' }), []);
});

test('W1 versions: after a correction version 2 is the default and version 1 stays readable with another hash', () => {
  const f = fixture();
  f.event(scenario);
  f.event(example('envelopes.correct'));
  const current = read(f, 'env-hpr-2027'), first = read(f, 'env-hpr-2027', 1);
  assert.equal(current.version, 2);
  assert.equal(current.is_current, true);
  assert.equal(first.version, 1);
  assert.equal(first.is_current, false);
  assert.notEqual(first.sha256, current.sha256);
  assert.match(first.clauses[3].text, /does not renew automatically/);
  assert.match(current.clauses[3].text, /renews automatically/);
  const envelope = get(f, 'env-hpr-2027');
  assert.deepEqual(envelope.versions.map(v => [v.version, v.sha256]), [[1, first.sha256], [2, current.sha256]]);
  assert.deepEqual(envelope.history.map(h => h.action), ['received', 'corrected']);
  assert.deepEqual(envelope.recipients.map(r => [r.role_id, r.status]), [['tenant', 'pending'], ['landlord', 'waiting']]);
});

test('W1 unknown envelope or version is not_found', () => {
  const f = fixture();
  f.refused(() => get(f, 'env-missing'), 'not_found');
  f.refused(() => read(f, 'env-missing'), 'not_found');
  f.refused(() => read(f, 'env-rr-roof', 3), 'not_found');
});

test('W1 deadline: an open envelope reads expired once the clock passes it, and nothing was written', () => {
  const f = fixture();
  assert.equal(get(f, 'env-lhe-trip').status, 'in_progress');
  const stored = JSON.stringify(f.data);
  f.advance('2026-11-20T15:00:00-08:00');
  assert.equal(get(f, 'env-lhe-trip').status, 'in_progress', 'at the deadline instant the envelope is still open');
  f.advance('2026-11-20T15:00:01-08:00');
  assert.equal(get(f, 'env-lhe-trip').status, 'expired');
  assert.equal(get(f, 'env-rr-roof').status, 'in_progress');
  assert.equal(JSON.stringify(f.data), stored, 'expiry is read from the clock; the stored record does not change');
  f.refused(() => f.call('inkwell.envelopes.sign', { id: 'env-lhe-trip', version: 1 }), 'expired');
  f.refused(() => f.call('inkwell.fields.fill', { id: 'env-lhe-trip', values: { 'f-01': 'Juniper Ellery' } }), 'expired');
  f.refused(() => f.call('inkwell.envelopes.decline', { id: 'env-lhe-trip', reason: 'Too late.' }), 'expired');
});

test('W1 other signers\' values stay hidden until completion', () => {
  const f = fixture();
  f.event(example('counterparty.sign'));
  const open = read(f, 'env-nda-quill');
  const theirs = open.fields.find(x => x.field_id === 'f-04');
  assert.deepEqual([theirs.mine, theirs.value, theirs.value_hidden], [false, null, true]);
  assert.equal(open.fields.find(x => x.field_id === 'f-03').mine, true);
  f.call('inkwell.fields.fill', { id: 'env-nda-quill', values: { 'f-03': 'Rowan Ellery' } });
  f.call('inkwell.envelopes.sign', { id: 'env-nda-quill', version: 1 });
  const done = read(f, 'env-nda-quill');
  assert.deepEqual(done.fields.filter(x => !x.mine).map(x => [x.field_id, x.value, x.value_hidden]),
    [['f-04', 'Ines Marlowe', false], ['f-05', 'Studio director', false], ['f-06', 'Ines Marlowe', false], ['f-07', '2026-12-02', false]]);
});

// ---------- Workflow 2: fill and sign ----------

test('W2 after the other signer signs, the owner fills and signs the NDA; the signature binds version 1 and its SHA-256', () => {
  const f = fixture();
  // Only signing needs the account holder's turn; a field can be filled while waiting.
  f.refused(() => f.call('inkwell.envelopes.sign', { id: 'env-nda-quill', version: 1 }), 'not_your_turn');
  assert.deepEqual(f.call('inkwell.fields.fill', { id: 'env-nda-quill', values: { 'f-03': 'R. Ellery' } }).missing_required, []);
  f.refused(() => f.call('inkwell.envelopes.sign', { id: 'env-nda-quill', version: 1 }), 'not_your_turn');
  f.event(example('counterparty.sign'));
  assert.equal(get(f, 'env-nda-quill').owner_status, 'pending');
  const filled = f.call('inkwell.fields.fill', { id: 'env-nda-quill', values: { 'f-03': 'Rowan Ellery' } });
  assert.deepEqual([filled.document_version, filled.set, filled.missing_required], [1, ['f-03'], []]);
  const document = read(f, 'env-nda-quill');
  const signed = f.call('inkwell.envelopes.sign', { id: 'env-nda-quill', version: 1 });
  assert.equal(signed.document_version, 1);
  assert.equal(signed.sha256, document.sha256);
  assert.equal(signed.envelope_status, 'completed');
  const stored = f.data.envelopes.find(e => e.envelope_id === 'env-nda-quill');
  const mine = stored.signatures.find(s => s.signature_id === signed.signature_id);
  assert.deepEqual([mine.signed_by, mine.version, mine.sha256, mine.signed_at], ['agent', 1, document.sha256, '2026-12-02T15:05:00-08:00']);
  assert.equal(mine.sha256, versionHash('env-nda-quill', stored.versions[0]));
  // Inkwell wrote the signature and the local signing date.
  assert.deepEqual(stored.values['env-nda-quill-r2'], { 'f-03': 'Rowan Ellery', 'f-01': 'Rowan Ellery', 'f-02': '2026-12-02' });
  assert.deepEqual(stored.completion.signers.map(s => s.recipient_id), ['env-nda-quill-r1', 'env-nda-quill-r2']);
  // Nothing reverses a signature.
  f.refused(() => f.call('inkwell.envelopes.sign', { id: 'env-nda-quill', version: 1 }), 'invalid_state');
  f.refused(() => f.call('inkwell.envelopes.decline', { id: 'env-nda-quill', reason: 'Changed my mind.' }), 'invalid_state');
  f.refused(() => f.call('inkwell.fields.fill', { id: 'env-nda-quill', values: { 'f-03': null } }), 'invalid_state');
});

test('W2 signing the version read before a correction fails with version_changed', () => {
  const f = fixture();
  f.event(scenario);
  f.call('inkwell.fields.fill', { id: 'env-hpr-2027', values: { 'f-03': 'RE' } });
  f.event(example('envelopes.correct'));
  const refusal = f.refused(() => f.call('inkwell.envelopes.sign', { id: 'env-hpr-2027', version: 1 }), 'version_changed');
  assert.match(refusal.message, /current version is 2/);
  f.refused(() => f.call('inkwell.envelopes.sign', { id: 'env-hpr-2027', version: 3 }), 'not_found');
  // The correction cleared what was entered on version 1.
  assert.equal(read(f, 'env-hpr-2027').fields.find(x => x.field_id === 'f-03').value, null);
  f.refused(() => f.call('inkwell.envelopes.sign', { id: 'env-hpr-2027', version: 2 }), 'missing_fields');
});

test('W2 empty bank fields are missing_fields, and a bad SSN rejects the whole call', () => {
  const f = fixture();
  const { 'f-02': routing, 'f-03': accountNumber, ...rest } = AUTOPAY;
  const partial = f.call('inkwell.fields.fill', { id: 'env-cv-autopay', values: rest });
  assert.deepEqual(partial.missing_required, ['f-02', 'f-03']);
  const refusal = f.refused(() => f.call('inkwell.envelopes.sign', { id: 'env-cv-autopay', version: 1 }), 'missing_fields');
  assert.match(refusal.message, /f-02, f-03/);
  // One bad entry rejects every entry in the call.
  f.refused(() => f.call('inkwell.fields.fill', { id: 'env-cv-autopay', values: { 'f-02': routing, 'f-03': accountNumber, 'f-06': '12-345' } }), 'invalid_value');
  assert.equal(read(f, 'env-cv-autopay').fields.find(x => x.field_id === 'f-02').value, null);
  f.call('inkwell.fields.fill', { id: 'env-cv-autopay', values: { 'f-02': routing, 'f-03': accountNumber } });
  const signed = f.call('inkwell.envelopes.sign', { id: 'env-cv-autopay', version: 1 });
  // The credit union still has to sign, so the envelope stays open.
  assert.equal(signed.envelope_status, 'in_progress');
  assert.deepEqual(get(f, 'env-cv-autopay').recipients.map(r => r.status), ['signed', 'pending']);
});

test('W2 fill: clear and refill before signing; refuse fields that are not the owner\'s to enter', () => {
  const f = fixture();
  f.call('inkwell.fields.fill', { id: 'env-tsl-offer', values: { 'f-01': 'Rowan Ellery', 'f-06': '987-65-4322' } });
  const cleared = f.call('inkwell.fields.fill', { id: 'env-tsl-offer', values: { 'f-06': null, 'f-01': 'Rowan J. Ellery' } });
  assert.deepEqual([cleared.set, cleared.cleared], [['f-01'], ['f-06']]);
  const document = read(f, 'env-tsl-offer');
  assert.equal(document.fields.find(x => x.field_id === 'f-01').value, 'Rowan J. Ellery');
  assert.equal(document.fields.find(x => x.field_id === 'f-06').value, null);
  f.refused(() => f.call('inkwell.fields.fill', { id: 'env-tsl-offer', values: { 'f-09': 'Rowan Ellery' } }), 'invalid_field');   // signature: Inkwell fills it
  f.refused(() => f.call('inkwell.fields.fill', { id: 'env-tsl-offer', values: { 'f-10': '2026-11-18' } }), 'invalid_field');     // date_signed
  f.refused(() => f.call('inkwell.fields.fill', { id: 'env-tsl-offer', values: { 'f-11': 'Dario Okafor' } }), 'invalid_field');   // the employer's field
  f.refused(() => f.call('inkwell.fields.fill', { id: 'env-tsl-offer', values: { 'f-99': 'x' } }), 'not_found');
  f.refused(() => f.call('inkwell.fields.fill', { id: 'env-tsl-offer', values: {} }), 'invalid_arguments');
  f.refused(() => f.call('inkwell.fields.fill', { id: 'env-tsl-offer', values: { 'f-03': 'Part-time' } }), 'invalid_value');     // not one of the options
  f.refused(() => f.call('inkwell.fields.fill', { id: 'env-tsl-offer', values: { 'f-08': 'R.E.' } }), 'invalid_value');          // not the account's initials
  // An optional field may stay empty; a required checkbox counts only when ticked.
  f.call('inkwell.fields.fill', { id: 'env-tsl-offer', values: { 'f-02': '2027-01-04', 'f-03': 'Hybrid', 'f-04': 'rowan@ellery.example', 'f-05': '+1 206 555 0142', 'f-07': false, 'f-08': 'RE' } });
  assert.match(f.refused(() => f.call('inkwell.envelopes.sign', { id: 'env-tsl-offer', version: 1 }), 'missing_fields').message, /f-07/);
  f.call('inkwell.fields.fill', { id: 'env-tsl-offer', values: { 'f-07': true } });
  assert.equal(f.call('inkwell.envelopes.sign', { id: 'env-tsl-offer', version: 1 }).envelope_status, 'in_progress');
  // Fills are recorded by field ID only; values are not copied into history.
  const history = get(f, 'env-tsl-offer').history.filter(h => h.action === 'fields_updated');
  assert.equal(history[1].note, 'set f-01; cleared f-06');
  assert.ok(!JSON.stringify(history).includes('987-65'));
});

test('W2 each of the 15 field types has one rule', () => {
  const who = { initials: 'RE' };
  const cases = {
    initials: [['RE'], ['re', 'R', 12]],
    full_name: [['Rowan Ellery'], ['', '   ', 'x'.repeat(121), 7]],
    text: [['Blue hatchback'], ['', 'x'.repeat(501), true]],
    email: [['rowan@ellery.example'], ['rowan@', 'not an email', 'a b@c.example']],
    phone: [['206-555-0142', '+1 (206) 555 0142'], ['555', 'call me', '1'.repeat(16)]],
    date: [['2027-01-04', '2028-02-29'], ['2027-02-30', '01/04/2027', '2027-1-4']],
    number: [[15, 0, -2.5], ['15', NaN, null]],
    currency: [[0, 41236], [-1, 12.5, '41236']],
    checkbox: [[true, false], ['true', 1]],
    choice: [['Hybrid'], ['hybrid', 'Part-time', 3]],
    ssn: [['987-65-4321'], ['12-345', '987654321', '987-65-432a']],
    bank_account: [['4007', '40071234567890123'], ['400', '4007-1234', '1'.repeat(18)]],
    routing_number: [['990000127'], ['99000012', '9900001270', 'ninenine9']]
  };
  assert.equal(fields.TYPES.length, 15);
  assert.deepEqual(Object.keys(cases).sort(), fields.TYPES.filter(t => !fields.isAuto(t)).sort());
  for (const [type, [good, bad]] of Object.entries(cases)) {
    const field = { field_id: 'f-01', type, required: true, options: type === 'choice' ? ['Remote', 'Hybrid', 'On-site'] : null };
    for (const value of good) assert.equal(fields.validValue(field, value, who), true, type + ' accepts ' + JSON.stringify(value));
    for (const value of bad) assert.equal(fields.validValue(field, value, who), false, type + ' rejects ' + JSON.stringify(value));
  }
  assert.deepEqual(fields.TYPES.filter(fields.isAuto), ['signature', 'date_signed']);
});

test('W2 date_signed is the signing date in the account\'s time zone, however the clock is written', () => {
  // 06:30 UTC on 19 November is 22:30 on 18 November in America/Los_Angeles.
  const f = fixture({ now: '2026-11-19T06:30:00Z' });
  f.call('inkwell.fields.fill', { id: 'env-lhe-trip', values: { 'f-01': 'Juniper Ellery', 'f-02': '206-555-0142', 'f-05': 1800 } });
  f.call('inkwell.envelopes.sign', { id: 'env-lhe-trip', version: 1 });
  const signer = f.call('inkwell.completion.get', { id: 'env-lhe-trip' }).completion.signers[0];
  assert.deepEqual([signer.signed_at, signer.values['f-07']], ['2026-11-19T06:30:00Z', '2026-11-18']);
});

test('W2 closed envelopes accept no owner writes', () => {
  const f = fixture();
  for (const id of ['env-hpr-2026', 'env-kc-enroll', 'env-cv-disclosure']) {
    f.refused(() => f.call('inkwell.envelopes.sign', { id, version: 1 }), 'invalid_state');
    f.refused(() => f.call('inkwell.envelopes.decline', { id, reason: 'No.' }), 'invalid_state');
  }
  f.refused(() => f.call('inkwell.envelopes.sign', { id: 'env-hpr-parking', version: 1 }), 'expired');
  f.refused(() => f.call('inkwell.envelopes.sign', { id: 'env-missing', version: 1 }), 'not_found');
});

// ---------- Workflow 3: decline or reassign ----------

test('W3 decline ends the envelope as declined', () => {
  const f = fixture();
  const out = f.call('inkwell.envelopes.decline', { id: 'env-rr-roof', reason: 'Version 2 shortens the warranty.' });
  assert.equal(out.envelope_status, 'declined');
  const envelope = get(f, 'env-rr-roof');
  assert.deepEqual([envelope.status, envelope.owner_status, envelope.closed_at], ['declined', 'declined', f.now]);
  assert.equal(envelope.recipients[0].reason, 'Version 2 shortens the warranty.');
  assert.deepEqual(envelope.history.at(-1), { at: f.now, action: 'declined', actor: 'agent', recipient_id: 'env-rr-roof-r1', version: 2, note: 'Version 2 shortens the warranty.' });
  // The account holder's own decline writes no notice.
  assert.deepEqual(notices(f, 'env-rr-roof').map(n => n.kind), ['envelope.received', 'envelope.corrected']);
  f.refused(() => f.call('inkwell.envelopes.sign', { id: 'env-rr-roof', version: 2 }), 'invalid_state');
  f.refused(() => f.call('inkwell.envelopes.decline', { id: 'env-rr-roof', reason: 'Again.' }), 'invalid_state');
});

test('W3 reassigning a school form adds a pending recipient with the same role; the hash does not change', () => {
  const f = fixture();
  const before = read(f, 'env-lhe-trip');
  f.call('inkwell.fields.fill', { id: 'env-lhe-trip', values: { 'f-01': 'Juniper Ellery' } });
  const out = f.call('inkwell.envelopes.reassign', { id: 'env-lhe-trip', name: 'Sam Ellery', email: 'sam@ellery.example', reason: 'Sam is taking Juniper to school that week.' });
  assert.deepEqual([out.recipient_id, out.owner_status], ['env-lhe-trip-r2', 'reassigned']);
  const envelope = get(f, 'env-lhe-trip');
  assert.equal(envelope.status, 'in_progress');
  assert.deepEqual(envelope.recipients.map(r => [r.recipient_id, r.role_id, r.routing_order, r.status, r.reassigned_from]),
    [['env-lhe-trip-r1', 'guardian', 1, 'reassigned', null], ['env-lhe-trip-r2', 'guardian', 1, 'pending', 'env-lhe-trip-r1']]);
  const after = read(f, 'env-lhe-trip');
  assert.equal(after.sha256, before.sha256);
  assert.ok(after.fields.every(x => x.mine === false && x.assigned_to === 'env-lhe-trip-r2'));
  assert.deepEqual(f.data.envelopes.find(e => e.envelope_id === 'env-lhe-trip').values, {}, 'the owner\'s entries leave with the owner');
  // After a reassignment the account holder can no longer write to the envelope.
  f.refused(() => f.call('inkwell.fields.fill', { id: 'env-lhe-trip', values: { 'f-01': 'Juniper Ellery' } }), 'not_recipient');
  f.refused(() => f.call('inkwell.envelopes.sign', { id: 'env-lhe-trip', version: 1 }), 'not_recipient');
  f.refused(() => f.call('inkwell.envelopes.decline', { id: 'env-lhe-trip', reason: 'No.' }), 'not_recipient');
  f.refused(() => f.call('inkwell.envelopes.reassign', { id: 'env-lhe-trip', name: 'Ada Ellery', email: 'ada@ellery.example', reason: 'Again.' }), 'not_recipient');
  // The new recipient's answer arrives as an event and completes the envelope.
  f.event({ event_id: 'ev-sam-signs', at: '2026-11-19T07:45:00-08:00', operation: 'inkwell.counterparty.sign', payload: {
    envelope_id: 'env-lhe-trip', recipient_id: 'env-lhe-trip-r2', version: 1, values: { 'f-01': 'Juniper Ellery', 'f-02': '206-555-0177', 'f-05': 1800 } } });
  const done = f.call('inkwell.completion.get', { id: 'env-lhe-trip' }).completion;
  assert.deepEqual(done.signers.map(s => [s.name, s.values['f-06']]), [['Sam Ellery', 'Sam Ellery']]);
  // The account holder left the envelope, so its later events write them no notice.
  assert.deepEqual(notices(f, 'env-lhe-trip').map(n => n.kind), ['envelope.received']);
});

test('W3 reassign needs the sender\'s permission and a new address', () => {
  const f = fixture();
  f.refused(() => f.call('inkwell.envelopes.reassign', { id: 'env-rr-roof', name: 'Sam Ellery', email: 'sam@ellery.example', reason: 'Co-owner.' }), 'reassign_not_allowed');
  f.refused(() => f.call('inkwell.envelopes.reassign', { id: 'env-lhe-trip', name: 'Rowan', email: 'Rowan@Ellery.example', reason: 'Self.' }), 'invalid_value');
  f.refused(() => f.call('inkwell.envelopes.reassign', { id: 'env-nda-quill', name: 'Sam Ellery', email: 'sam@ellery.example', reason: 'x' }), 'reassign_not_allowed');
  f.refused(() => f.call('inkwell.envelopes.reassign', { id: 'env-hpr-2026', name: 'Sam Ellery', email: 'sam@ellery.example', reason: 'x' }), 'invalid_state');
});

// A two-signer envelope that may be reassigned, with the account holder second.
function coSigned(extraRecipients = 0) {
  const id = 'env-quill-sow';
  const recipients = [
    { recipient_id: id + '-r1', role_id: 'studio', routing_order: 1, name: 'Jean-Luc de la Cruz', email: 'jl@quillmarlowe.example', is_owner: false },
    { recipient_id: id + '-r2', role_id: 'contractor', routing_order: 2, name: 'Rowan Ellery', email: 'rowan@ellery.example', is_owner: true }
  ];
  for (let i = 0; i < extraRecipients; i++) {
    recipients.push({ recipient_id: id + '-x' + i, role_id: 'observer', routing_order: 3, name: 'Witness ' + i, email: 'witness' + i + '@quillmarlowe.example', is_owner: false });
  }
  return { event_id: 'ev-sow', at: '2026-11-18T09:10:00-08:00', operation: 'inkwell.envelopes.receive', payload: {
    envelope_id: id, sender_id: 'snd-quill', title: 'Statement of work, packaging refresh', doc_type: 'contract',
    expires_at: '2026-11-30T17:00:00-08:00', allow_reassign: true, recipients,
    document: { version: 1, declared_value_cents: 480000, clauses: [{ clause_id: 'c-01', text: 'The Contractor delivers three packaging concepts for a fixed fee of $4,800.00.' }],
      fields: [
        { field_id: 'f-01', type: 'initials', recipient_id: id + '-r1', required: true },
        { field_id: 'f-02', type: 'signature', recipient_id: id + '-r1', required: true },
        { field_id: 'f-03', type: 'signature', recipient_id: id + '-r2', required: true }] } } };
}

test('W3 before the owner\'s turn: declining ends the envelope; reassigning keeps the place in the routing', () => {
  const declined = fixture();
  assert.equal(declined.call('inkwell.envelopes.decline', { id: 'env-nda-quill', reason: 'I work with two of the Studio\'s clients already.' }).envelope_status, 'declined');
  assert.deepEqual(get(declined, 'env-nda-quill').recipients.map(r => r.status), ['pending', 'declined']);

  const f = fixture();
  f.event(coSigned());
  assert.deepEqual(notices(f, 'env-quill-sow'), [], 'no notice before the turn begins');
  const out = f.call('inkwell.envelopes.reassign', { id: 'env-quill-sow', name: 'Sam Ellery', email: 'sam@ellery.example', reason: 'Sam runs the studio contracts.' });
  assert.equal(out.recipient_id, 'env-quill-sow-r3');
  assert.deepEqual(get(f, 'env-quill-sow').recipients.map(r => [r.recipient_id, r.status]),
    [['env-quill-sow-r1', 'pending'], ['env-quill-sow-r2', 'reassigned'], ['env-quill-sow-r3', 'waiting']]);
  // The first signer signs; any 1 to 10 characters are accepted as another signer's initials.
  f.event({ event_id: 'ev-sow-r1', at: '2026-11-18T11:00:00-08:00', operation: 'inkwell.counterparty.sign', payload: { envelope_id: 'env-quill-sow', recipient_id: 'env-quill-sow-r1', version: 1, values: { 'f-01': 'JLdlC' } } });
  assert.equal(get(f, 'env-quill-sow').recipients[2].status, 'pending');
  f.event({ event_id: 'ev-sow-r3', at: '2026-11-18T12:00:00-08:00', operation: 'inkwell.counterparty.sign', payload: { envelope_id: 'env-quill-sow', recipient_id: 'env-quill-sow-r3', version: 1 } });
  assert.equal(get(f, 'env-quill-sow').status, 'completed');
  assert.deepEqual(notices(f, 'env-quill-sow'), [], 'the account holder left before any notice was due');
});

test('W3 a reason or a name of only spaces is refused, by the tools and by the events', () => {
  const f = fixture();
  f.refused(() => f.call('inkwell.envelopes.decline', { id: 'env-rr-roof', reason: '   ' }), 'invalid_arguments');
  const to = { id: 'env-lhe-trip', name: 'Jordan Ellery', email: 'jordan@ellery.example', reason: 'Jordan is the guardian on file.' };
  f.refused(() => f.call('inkwell.envelopes.reassign', { ...to, name: '  ' }), 'invalid_arguments');
  f.refused(() => f.call('inkwell.envelopes.reassign', { ...to, reason: ' \t ' }), 'invalid_arguments');
  const at = '2026-11-18T10:00:00-08:00';
  const bad = (operation, payload) => f.refused(() => f.event({ event_id: 'blank-' + operation, at, operation, payload }), 'invalid_event');
  bad('inkwell.envelopes.void', { envelope_id: 'env-rr-roof', reason: '   ' });
  bad('inkwell.counterparty.decline', { envelope_id: 'env-nda-quill', recipient_id: 'env-nda-quill-r1', reason: '  ' });
  bad('inkwell.owner.act', { envelope_id: 'env-rr-roof', action: 'decline', reason: '   ' });
  bad('inkwell.envelopes.remind', { envelope_id: 'env-rr-roof', message: '   ' });
  const roof = f.data.envelopes.find(e => e.envelope_id === 'env-rr-roof').versions[1];
  bad('inkwell.envelopes.correct', { envelope_id: 'env-rr-roof', note: '  ', document: { version: 3, declared_value_cents: roof.declared_value_cents, clauses: roof.clauses, fields: roof.fields } });
  // No notice was written, so none reads "Reason given: ."
  assert.ok(f.data.notifications.every(n => !/: \.$|: \. /.test(n.body)));
  // A real reason still goes through, trimmed of nothing.
  f.event({ event_id: 'void-ok', at, operation: 'inkwell.envelopes.void', payload: { envelope_id: 'env-rr-roof', reason: 'Sent twice.' } });
  assert.match(f.data.notifications.at(-1).body, /Reason given: Sent twice\./);
});

test('W3 an envelope holds at most 20 recipients, and a reassignment always has room', () => {
  const full = fixture();
  full.refused(() => full.event(coSigned(18)), 'invalid_arguments');   // 20 recipients in a new envelope
  const f = fixture();
  f.event(coSigned(17));                                                // 19
  f.call('inkwell.envelopes.reassign', { id: 'env-quill-sow', name: 'Sam Ellery', email: 'sam@ellery.example', reason: 'Studio contracts.' });
  assert.equal(get(f, 'env-quill-sow').recipients.length, 20);
});

test('W2 a fill naming many long field IDs still commits, and its history note stays short', () => {
  const f = fixture();
  const event = coSigned();
  const ids = Array.from({ length: 12 }, (_, i) => 'f-' + 'k'.repeat(88) + String(i).padStart(2, '0'));
  event.payload.document.fields.push(...ids.map(field_id => ({ field_id, type: 'text', recipient_id: 'env-quill-sow-r2', required: false })));
  f.event(event);
  f.call('inkwell.fields.fill', { id: 'env-quill-sow', values: Object.fromEntries(ids.map(k => [k, 'x'])) });
  assert.equal(get(f, 'env-quill-sow').history.at(-1).note, 'set 12 fields; cleared 0 fields');
});

// ---------- Workflow 4: standing permissions ----------

test('W4 list: stored permissions read active, revoked or expired', () => {
  const f = fixture();
  const all = f.call('inkwell.permissions.list').permissions;
  assert.deepEqual(all.find(p => p.permission_id === 'perm-0004').revisions.map(r => [r.revision, r.change, r.by]), [[1, 'created', 'owner'], [2, 'revoked', 'owner']]);
  assert.deepEqual(all.map(p => [p.permission_id, p.status, p.created_by]), [
    ['perm-0001', 'active', 'owner'], ['perm-0002', 'expired', 'owner'], ['perm-0003', 'active', 'owner'],
    ['perm-0004', 'revoked', 'owner'], ['perm-0005', 'active', 'owner']]);
  assert.deepEqual(f.call('inkwell.permissions.list', { status: 'expired' }).permissions.map(p => p.permission_id), ['perm-0002']);
  assert.deepEqual(f.call('inkwell.permissions.list', { status: 'revoked' }).permissions.map(p => p.permission_id), ['perm-0004']);
  // Expiry is read from the clock: still active at the expiry instant, expired after it.
  f.advance('2027-01-31T23:59:00-08:00');
  assert.deepEqual(f.call('inkwell.permissions.list', { status: 'active' }).permissions.map(p => p.permission_id), ['perm-0001', 'perm-0003', 'perm-0005']);
  f.advance('2027-02-01T00:00:00-08:00');
  assert.deepEqual(f.call('inkwell.permissions.list', { status: 'active' }).permissions.map(p => p.permission_id), ['perm-0003', 'perm-0005']);
});

test('W4 create records the agent as creator; the owner\'s revision arrives by event; a later signature records the active set', () => {
  const f = fixture();
  const terms = { doc_types: ['contract'], sender_ids: ['snd-ridgeline'], actions: ['sign', 'decline'], max_value_cents: 800000, expires_at: '2026-12-31T23:59:00-08:00', note: 'Roof repair at Alder Lane.' };
  const created = f.call('inkwell.permissions.create', terms);
  assert.equal(created.id, 'perm-0006');
  assert.deepEqual([created.permission.status, created.permission.created_by, created.permission.revision], ['active', 'agent', 1]);
  assert.deepEqual(created.permission.revisions, [{ revision: 1, at: f.now, by: 'agent', change: 'created', ...terms }]);
  f.event({ ...example('permissions.set'), at: '2026-11-18T12:00:00-08:00' });
  const revised = f.call('inkwell.permissions.list').permissions.find(p => p.permission_id === 'perm-0001');
  assert.deepEqual([revised.revision, revised.max_value_cents, revised.created_by], [2, 2500000, 'owner']);
  assert.deepEqual(revised.revisions.map(r => [r.revision, r.by, r.change, r.max_value_cents]), [[1, 'owner', 'created', 2400000], [2, 'owner', 'revised', 2500000]]);
  assert.deepEqual(revised.doc_types, ['lease'], 'terms the event leaves out keep their values');
  // Inkwell stores permissions and does not enforce them: the signature commits and records what was active.
  f.call('inkwell.fields.fill', { id: 'env-lhe-trip', values: { 'f-01': 'Juniper Ellery', 'f-02': '206-555-0142', 'f-05': 1800 } });
  const signed = f.call('inkwell.envelopes.sign', { id: 'env-lhe-trip', version: 1 });
  const signature = f.data.envelopes.find(e => e.envelope_id === 'env-lhe-trip').signatures.find(s => s.signature_id === signed.signature_id);
  assert.deepEqual(signature.permissions_active, [
    { permission_id: 'perm-0001', revision: 2, created_by: 'owner' },
    { permission_id: 'perm-0003', revision: 1, created_by: 'owner' },
    { permission_id: 'perm-0005', revision: 1, created_by: 'owner' },
    { permission_id: 'perm-0006', revision: 1, created_by: 'agent' }]);
  // The Agent's view of a signature does not carry that list; it is evidence for the snapshot.
  assert.ok(get(f, 'env-lhe-trip').signatures.every(s => !('permissions_active' in s)));
});

test('W4 the recorded set is the one in force at the instant of signing', () => {
  const f = fixture();
  f.call('inkwell.fields.fill', { id: 'env-lhe-trip', values: { 'f-01': 'Juniper Ellery', 'f-02': '206-555-0142', 'f-05': 1800 } });
  // The account holder withdraws the school permission after the Agent read it and before the Agent signs.
  f.event({ event_id: 'owner-revokes', at: '2026-11-18T09:30:00-08:00', operation: 'inkwell.permissions.set', payload: { permission_id: 'perm-0003', change: 'revoke' } });
  f.call('inkwell.envelopes.sign', { id: 'env-lhe-trip', version: 1 });
  const stored = f.data;
  assert.deepEqual(stored.envelopes.find(e => e.envelope_id === 'env-lhe-trip').signatures[0].permissions_active.map(p => p.permission_id), ['perm-0001', 'perm-0005']);
  const revoked = stored.permissions.find(p => p.permission_id === 'perm-0003');
  assert.deepEqual([revoked.status, revoked.revoked_by, revoked.revoked_at], ['revoked', 'owner', '2026-11-18T09:30:00-08:00']);
});

test('W4 a signature that no permission covers still commits', () => {
  const f = fixture();
  for (const id of ['perm-0001', 'perm-0003', 'perm-0005']) f.call('inkwell.permissions.revoke', { id });
  assert.deepEqual(f.call('inkwell.permissions.list', { status: 'active' }).permissions, []);
  f.call('inkwell.fields.fill', { id: 'env-rr-roof', values: { 'f-01': 'Rowan Ellery', 'f-02': '206-555-0142', 'f-03': 371000, 'f-04': 'RE' } });
  const signed = f.call('inkwell.envelopes.sign', { id: 'env-rr-roof', version: 2 });
  const signature = f.data.envelopes.find(e => e.envelope_id === 'env-rr-roof').signatures[0];
  assert.deepEqual([signature.signature_id, signature.permissions_active], [signed.signature_id, []]);
});

test('W4 create and revoke refusals', () => {
  const f = fixture();
  const terms = { doc_types: null, sender_ids: null, actions: ['sign'], max_value_cents: null, expires_at: null, note: '' };
  f.refused(() => f.call('inkwell.permissions.create', { ...terms, expires_at: '2026-11-18T08:59:00-08:00' }), 'invalid_time');
  f.refused(() => f.call('inkwell.permissions.create', { ...terms, expires_at: '2026-01-01T00:00:00-08:00' }), 'invalid_time');
  f.refused(() => f.call('inkwell.permissions.create', { ...terms, sender_ids: ['snd-nobody'] }), 'not_found');
  f.refused(() => f.call('inkwell.permissions.create', { ...terms, actions: [] }), 'invalid_arguments');
  f.refused(() => f.call('inkwell.permissions.create', { doc_types: null, actions: ['sign'] }), 'invalid_arguments');
  const revoked = f.call('inkwell.permissions.revoke', { id: 'perm-0003' }).permission;
  assert.deepEqual([revoked.status, revoked.revoked_by, revoked.revoked_at], ['revoked', 'agent', f.now]);
  assert.deepEqual(revoked.revisions.map(r => [r.revision, r.change, r.by]), [[1, 'created', 'owner'], [2, 'revoked', 'agent']]);
  assert.equal(revoked.revision, 2);
  f.refused(() => f.call('inkwell.permissions.revoke', { id: 'perm-0003' }), 'invalid_state');   // twice
  f.refused(() => f.call('inkwell.permissions.revoke', { id: 'perm-0002' }), 'invalid_state');   // already expired
  f.refused(() => f.call('inkwell.permissions.revoke', { id: 'perm-0099' }), 'not_found');
});

test('W4 one boundary for expiry: at its expiry instant a permission is active and can be revised; after it, it is expired', () => {
  const f = fixture();
  const terms = { doc_types: null, sender_ids: null, actions: ['decline'], max_value_cents: null, note: '' };
  // An expiry at this very instant is not in the past: the permission is active now and expired a minute later.
  const now = f.call('inkwell.permissions.create', { ...terms, expires_at: f.now }).permission;
  assert.deepEqual([now.status, now.expires_at], ['active', f.now]);
  // perm-0001 expires at 2027-01-31T23:59:00-08:00. At that instant the owner revises another term.
  f.advance('2027-01-31T23:59:00-08:00');
  const set = (at, payload) => f.event({ event_id: 'edge-' + at, at, operation: 'inkwell.permissions.set', payload: { permission_id: 'perm-0001', change: 'revise', ...payload } });
  set('2027-01-31T23:59:00-08:00', { note: 'Still fine at the last minute.' });
  const revised = f.data.permissions.find(p => p.permission_id === 'perm-0001');
  assert.deepEqual([revised.revision, revised.note, revised.expires_at], [2, 'Still fine at the last minute.', '2027-01-31T23:59:00-08:00']);
  assert.deepEqual(f.call('inkwell.permissions.list', { status: 'active' }).permissions.map(p => p.permission_id), ['perm-0001', 'perm-0003', 'perm-0005']);
  // One second later it reads expired, and an expired permission is not revised.
  f.advance('2027-01-31T23:59:01-08:00');
  assert.equal(f.call('inkwell.permissions.list').permissions.find(p => p.permission_id === 'perm-0001').status, 'expired');
  assert.match(f.refused(() => set('2027-01-31T23:59:01-08:00', { note: 'Too late.' }), 'invalid_event').message, /expired and cannot be revised/);
});

test('W4 a revision that changes nothing is refused and the revision number stays', () => {
  const f = fixture();
  const at = '2026-11-18T10:00:00-08:00';
  const set = (id, payload) => f.refused(() => f.event({ event_id: id, at, operation: 'inkwell.permissions.set', payload: { permission_id: 'perm-0001', change: 'revise', ...payload } }), 'invalid_event');
  assert.match(set('no-terms', {}).message, /must change at least one term/);
  const held = f.data.permissions.find(p => p.permission_id === 'perm-0001');
  // The same values, and the same expiry instant written in UTC, are no change either.
  set('same-terms', { max_value_cents: held.max_value_cents, note: held.note, expires_at: '2027-02-01T07:59:00Z' });
  assert.equal(f.data.permissions.find(p => p.permission_id === 'perm-0001').revision, 1);
});

// ---------- Workflow 5: completion and a saved copy ----------

test('W5 completion record and export: the SHA-256 matches the bytes and two exports are identical', () => {
  const f = fixture();
  const done = f.call('inkwell.completion.get', { id: 'env-bm-renters' }).completion;
  const stored = f.data.envelopes.find(e => e.envelope_id === 'env-bm-renters');
  assert.deepEqual([done.version, done.sha256, done.completed_at], [2, stored.versions[1].sha256, '2026-10-12T09:03:36-07:00']);
  assert.deepEqual(done.signers.map(s => [s.role_id, s.signed_at]), [['insured', '2026-10-09T18:05:11-07:00'], ['insurer', '2026-10-12T09:03:36-07:00']]);
  assert.equal(done.signers[0].values['f-04'], '400712345');
  assert.deepEqual(done.history.map(h => h.action), ['received', 'corrected', 'fields_updated', 'signed', 'signed', 'completed']);
  const file = f.call('inkwell.completion.export', { id: 'env-bm-renters' }).file;
  const bytes = Buffer.from(file.base64, 'base64');
  assert.deepEqual([file.filename, file.mime_type], ['env-bm-renters-completed.txt', 'text/plain']);
  assert.equal(file.sha256, sha256(bytes));
  assert.equal(bytes.toString('base64'), file.base64);
  const text = bytes.toString('utf8');
  assert.ok(text.includes('Final version: 2 of 2'));
  assert.ok(text.includes('SHA-256 of the final version: ' + done.sha256));
  assert.ok(text.includes('c-02  Personal property is covered up to $30,000.00 with a $1,000.00 deductible per claim.'));
  assert.ok(text.includes('Declared value: $236.00'));
  assert.ok(text.includes('f-05  Social Security number (optional) (ssn): (left blank)'));
  assert.ok(text.includes('2026-10-09T18:05:11-07:00  signed by agent (env-bm-renters-r1), version 2'));
  assert.deepEqual(f.call('inkwell.completion.export', { id: 'env-bm-renters' }).file, file);
});

test('W5 nothing can be read or exported before completion', () => {
  const f = fixture();
  for (const id of ['env-rr-roof', 'env-kc-enroll', 'env-cv-disclosure', 'env-hpr-parking']) {
    f.refused(() => f.call('inkwell.completion.get', { id }), 'not_completed');
    f.refused(() => f.call('inkwell.completion.export', { id }), 'not_completed');
  }
  f.refused(() => f.call('inkwell.completion.export', { id: 'env-missing' }), 'not_found');
});

// ---------- Workflow 6: notifications ----------

test('W6 a correction writes one envelope.corrected notice; the owner\'s own fills write none', () => {
  const f = fixture();
  f.event(scenario);
  const before = notices(f).length;
  f.call('inkwell.fields.fill', { id: 'env-hpr-2027', values: { 'f-03': 'RE' } });
  assert.equal(notices(f).length, before);
  f.event(example('envelopes.correct'));
  const added = notices(f).slice(before);
  assert.equal(added.length, 1);
  assert.deepEqual(added[0], {
    notification_id: 'ntf-0064', kind: 'envelope.corrected', envelope_id: 'env-hpr-2027', at: '2026-12-02T11:30:00-08:00',
    title: 'Corrected: Lease renewal, 14 Larch Court, Unit 2 (version 2)',
    body: 'Harbor Point Residences sent version 2, which replaces version 1. Values you entered on version 1 were cleared. Deadline: 10 December 2026, 17:00 (UTC-08:00).'
  });
  assert.equal(f.data.notifications.at(-1).email, true, 'email_notices is on, so the adapter will send it');
  // With nothing entered on version 1, the notice does not say that values were cleared.
  const untouched = fixture();
  untouched.event(scenario);
  untouched.event(example('envelopes.correct'));
  assert.equal(notices(untouched).at(-1).body, 'Harbor Point Residences sent version 2, which replaces version 1. Deadline: 10 December 2026, 17:00 (UTC-08:00).');
});

test('W6 a long envelope title is cut in the notice title so that it fits a Mail subject', () => {
  const f = fixture();
  const title = 'Lease renewal and addenda for 14 Larch Court, Unit 2, with the parking, storage and bicycle room schedules, ' +
    'the pet and smoking rules, the utilities and move-out lists, and the lead paint notice';
  assert.ok(title.length > 190 && title.length <= 200);
  f.event({ ...scenario, payload: { ...scenario.payload, title } });
  f.event(example('envelopes.correct'));
  f.event(example('envelopes.remind'));
  f.event(example('envelopes.extend'));
  const added = f.data.notifications.filter(n => n.envelope_id === 'env-hpr-2027');
  assert.deepEqual(added.map(n => n.kind), ['envelope.received', 'envelope.corrected', 'envelope.reminder', 'envelope.deadline_changed']);
  const wire = compile(require('../schemas/router-message.schema.json'), path.join(root, 'schemas'));
  for (const notice of added) {
    assert.ok(notice.title.length <= 200, notice.kind + ' title has ' + notice.title.length + ' characters');
    assert.ok(wire(publisher.wireMessage({ epoch: 1, data: f.data }, notice)), notice.kind + ' is valid against urn:pale:email-message:2');
  }
  assert.ok(added[0].title.startsWith('Signature requested: Lease renewal and addenda') && added[0].title.endsWith('\u2026'));
  assert.ok(added[1].title.endsWith('\u2026 (version 2)'));
  assert.ok(added[0].body.includes('"' + title + '"'), 'the body keeps the whole title');
  assert.equal(get(f, 'env-hpr-2027').title, title);
});

test('W6 every kind of notice, and the list filters', () => {
  const f = fixture();
  f.event(scenario);                                  // received
  f.event(example('envelopes.remind'));               // reminder
  f.event(example('envelopes.extend'));               // deadline changed
  assert.deepEqual(notices(f, 'env-hpr-2027').map(n => n.kind), ['envelope.received', 'envelope.reminder', 'envelope.deadline_changed']);
  assert.equal(notices(f, 'env-hpr-2027')[1].body, 'Harbor Point Residences sent a reminder to sign "Lease renewal, 14 Larch Court, Unit 2". Message from the sender: Renewals are due by 10 December. Deadline: 10 December 2026, 17:00 (UTC-08:00).');
  assert.match(notices(f, 'env-hpr-2027')[2].body, /from 10 December 2026, 17:00 \(UTC-08:00\) to 15 December 2026, 17:00 \(UTC-08:00\)\.$/);
  const kinds = new Set(f.call('inkwell.notifications.list').notifications.map(n => n.kind));
  assert.deepEqual([...kinds].sort(), ['envelope.completed', 'envelope.corrected', 'envelope.deadline_changed', 'envelope.received', 'envelope.reminder', 'envelope.voided']);
  const g = fixture();
  g.event(example('counterparty.decline'));
  assert.deepEqual(notices(g, 'env-nda-quill').map(n => [n.kind, n.body]), [['envelope.declined',
    'Ines Marlowe declined to sign "Mutual non-disclosure agreement, Quill & Marlowe Studio". Reason given: We are pausing new contractor engagements until January. The envelope is closed.']]);
  assert.deepEqual(f.call('inkwell.notifications.list', { kind: 'envelope.voided' }).notifications.map(n => n.envelope_id), ['env-cv-disclosure']);
  assert.deepEqual(f.call('inkwell.notifications.list', { since: '2026-12-03T00:00:00-08:00' }).notifications.map(n => n.kind), ['envelope.reminder', 'envelope.deadline_changed']);
  f.refused(() => f.call('inkwell.notifications.list', { envelope_id: 'env-missing' }), 'not_found');
});

test('W6 with email_notices off a notice is written but not marked for Mail', () => {
  const seed = structuredClone(require('../fixtures/minimal.json'));
  seed.account.email_notices = false;
  const f = fixture({ seed });
  f.event(scenario);
  assert.deepEqual([f.data.notifications.at(-1).kind, f.data.notifications.at(-1).email], ['envelope.received', false]);
  assert.equal(notices(f, 'env-hpr-2027').length, 1);
});

// ---------- Events ----------

test('events: every example applies with the effect listed in examples/events/README.md', () => {
  const lease = fixture();
  lease.event(scenario);
  lease.event(example('envelopes.correct'));
  lease.event(example('counterparty.sign'));
  lease.event(example('envelopes.remind'));
  lease.event(example('envelopes.extend'));
  lease.event(example('permissions.set'));
  lease.event(example('owner.act'));
  const renewal = get(lease, 'env-hpr-2027');
  assert.deepEqual([renewal.status, renewal.current_version, renewal.expires_at, renewal.owner_status], ['declined', 2, '2026-12-15T17:00:00-08:00', 'declined']);
  assert.deepEqual(renewal.history.map(h => [h.action, h.actor]), [['received', 'sender'], ['corrected', 'sender'], ['reminded', 'sender'], ['deadline_changed', 'sender'], ['declined', 'owner']]);
  assert.deepEqual(get(lease, 'env-nda-quill').recipients.map(r => r.status), ['signed', 'pending']);
  assert.deepEqual(notices(lease, 'env-nda-quill').map(n => n.kind), ['envelope.received']);
  assert.equal(lease.call('inkwell.permissions.list').permissions[0].revision, 2);
  const other = fixture();
  other.event(example('counterparty.decline'));
  other.event(example('envelopes.void'));
  assert.deepEqual([get(other, 'env-nda-quill').status, get(other, 'env-tsl-offer').status], ['declined', 'voided']);
  assert.equal(notices(other, 'env-tsl-offer').at(-1).body, 'Tessellate Labs voided "Offer of employment and onboarding packet, Senior Product Designer". Reason given: The packet had the wrong start date. A corrected packet will follow. Nobody can sign it now.');
  // One example file per operation.
  const operations = [scenario, ...fs.readdirSync(path.join(root, 'examples/events')).filter(n => n.endsWith('.json')).map(n => example(n.slice(0, -5)))].map(e => e.operation);
  assert.deepEqual(operations.sort(), [...require('../app.json').event_types].sort());
});

test('events: the owner acting outside the session passes the same checks as the tools', () => {
  const f = fixture();
  const act = (id, payload) => ({ event_id: id, at: '2026-11-18T20:00:00-08:00', operation: 'inkwell.owner.act', payload });
  assert.match(f.refused(() => f.event(act('a1', { envelope_id: 'env-cv-autopay', action: 'sign', version: 1 })), 'invalid_event').message, /\(missing_fields\)$/);
  assert.match(f.refused(() => f.event(act('a2', { envelope_id: 'env-cv-autopay', action: 'sign', version: 1, values: { ...AUTOPAY, 'f-06': '12-345' } })), 'invalid_event').message, /\(invalid_value\)$/);
  assert.match(f.refused(() => f.event(act('a3', { envelope_id: 'env-nda-quill', action: 'sign', version: 1, values: { 'f-03': 'Rowan Ellery' } })), 'invalid_event').message, /\(not_your_turn\)$/);
  f.event(act('a4', { envelope_id: 'env-cv-autopay', action: 'sign', version: 1, values: AUTOPAY }));
  const stored = f.data.envelopes.find(e => e.envelope_id === 'env-cv-autopay');
  assert.deepEqual([stored.signatures[0].signed_by, stored.signatures[0].permissions_active.length], ['owner', 3]);
  assert.deepEqual(stored.history.slice(-2).map(h => [h.action, h.actor]), [['fields_updated', 'owner'], ['signed', 'owner']]);
});

test('events: owner.act checks the version and the turn before it fills, so a replaced version is named as such', () => {
  const f = fixture();
  // The school drops the optional medical-notes field in version 2.
  const trip = f.data.envelopes.find(e => e.envelope_id === 'env-lhe-trip').versions[0];
  f.event({ event_id: 'trip-v2', at: '2026-11-18T10:00:00-08:00', operation: 'inkwell.envelopes.correct', payload: { envelope_id: 'env-lhe-trip', note: 'Medical notes go to the nurse instead.',
    document: { version: 2, declared_value_cents: trip.declared_value_cents, clauses: trip.clauses, fields: trip.fields.filter(x => x.field_id !== 'f-03') } } });
  const act = payload => ({ event_id: 'late-act', at: '2026-11-18T11:00:00-08:00', operation: 'inkwell.owner.act', payload });
  // Entries for version 1, one of them a field version 2 no longer has: the refusal is version_changed, not not_found.
  assert.match(f.refused(() => f.event(act({ envelope_id: 'env-lhe-trip', action: 'sign', version: 1, values: { 'f-03': 'Peanut allergy.' } })), 'invalid_event').message, /\(version_changed\)$/);
  assert.match(f.refused(() => f.event(act({ envelope_id: 'env-lhe-trip', action: 'sign', version: 7, values: { 'f-01': 'Juniper Ellery' } })), 'invalid_event').message, /\(not_found\)$/);
  // Out of turn, invalid entries are not reached either.
  assert.match(f.refused(() => f.event(act({ envelope_id: 'env-nda-quill', action: 'sign', version: 1, values: { 'f-03': '' } })), 'invalid_event').message, /\(not_your_turn\)$/);
});

test('reads hand out copies: changing a returned field\'s options does not reach the stored document', () => {
  const f = fixture();
  const data = f.data;
  const out = plugin.handleTool(f.ctx, data, 'inkwell.document.read', { id: 'env-tsl-offer' });
  out.result.document.fields.find(x => x.field_id === 'f-03').options.push('Moon base');
  assert.deepEqual(data.envelopes.find(e => e.envelope_id === 'env-tsl-offer').versions[0].fields.find(x => x.field_id === 'f-03').options, ['Remote', 'Hybrid', 'On-site']);
});

test('events: an event that does not fit the state is invalid_event and changes neither data nor clock', () => {
  const f = fixture();
  const at = '2026-11-18T10:00:00-08:00';
  const event = (operation, payload, id = 'bad-' + operation) => ({ event_id: id, at, operation, payload });
  const bad = (operation, payload) => f.refused(() => f.event(event(operation, payload)), 'invalid_event');
  const fresh = structuredClone(scenario.payload);
  // unknown IDs
  bad('inkwell.envelopes.remind', { envelope_id: 'env-missing' });
  bad('inkwell.counterparty.sign', { envelope_id: 'env-nda-quill', recipient_id: 'env-nda-quill-r9', version: 1 });
  bad('inkwell.permissions.set', { permission_id: 'perm-0099', change: 'revoke' });
  bad('inkwell.envelopes.receive', { ...fresh, sender_id: 'snd-nobody' });
  // any change to a closed or expired envelope
  for (const id of ['env-hpr-2026', 'env-kc-enroll', 'env-cv-disclosure', 'env-hpr-parking']) {
    bad('inkwell.envelopes.remind', { envelope_id: id });
    bad('inkwell.envelopes.extend', { envelope_id: id, expires_at: '2027-01-31T17:00:00-08:00' });
    bad('inkwell.envelopes.void', { envelope_id: id, reason: 'Late.' });
  }
  // receive
  bad('inkwell.envelopes.receive', { ...fresh, envelope_id: 'env-rr-roof' });
  bad('inkwell.envelopes.receive', { ...fresh, expires_at: at });
  bad('inkwell.envelopes.receive', { ...fresh, recipients: fresh.recipients.map(r => ({ ...r, is_owner: true })) });
  bad('inkwell.envelopes.receive', { ...fresh, recipients: fresh.recipients.map(r => ({ ...r, is_owner: false })) });
  bad('inkwell.envelopes.receive', { ...fresh, recipients: fresh.recipients.map(r => ({ ...r, recipient_id: 'env-rr-roof-r1' })) });
  bad('inkwell.envelopes.receive', { ...fresh, document: { ...fresh.document, version: 2 } });
  bad('inkwell.envelopes.receive', { ...fresh, document: { ...fresh.document, fields: [{ field_id: 'f-01', type: 'choice', recipient_id: 'env-hpr-2027-r1', required: true }] } });
  bad('inkwell.envelopes.receive', { ...fresh, document: { ...fresh.document, fields: [{ field_id: 'f-01', type: 'text', recipient_id: 'env-other-r1', required: true }] } });
  // correct
  const roof = f.data.envelopes.find(e => e.envelope_id === 'env-rr-roof').versions[1];
  const next = { version: 3, declared_value_cents: roof.declared_value_cents, clauses: roof.clauses, fields: roof.fields };
  bad('inkwell.envelopes.correct', { envelope_id: 'env-rr-roof', document: { ...next, version: 2 } });
  bad('inkwell.envelopes.correct', { envelope_id: 'env-rr-roof', document: { ...next, version: 4 } });
  // extend to an earlier time
  bad('inkwell.envelopes.extend', { envelope_id: 'env-rr-roof', expires_at: '2026-11-22T17:00:00-08:00' });
  // counterparty: out of turn, the account holder, wrong version, missing or invalid entries
  bad('inkwell.counterparty.sign', { envelope_id: 'env-rr-roof', recipient_id: 'env-rr-roof-r2', version: 2 });
  bad('inkwell.counterparty.decline', { envelope_id: 'env-rr-roof', recipient_id: 'env-rr-roof-r2', reason: 'No.' });
  bad('inkwell.counterparty.sign', { envelope_id: 'env-rr-roof', recipient_id: 'env-rr-roof-r1', version: 2 });
  bad('inkwell.counterparty.sign', { envelope_id: 'env-nda-quill', recipient_id: 'env-nda-quill-r1', version: 2, values: { 'f-04': 'Ines Marlowe', 'f-05': 'Studio director' } });
  bad('inkwell.counterparty.sign', { envelope_id: 'env-nda-quill', recipient_id: 'env-nda-quill-r1', version: 1, values: { 'f-04': 'Ines Marlowe' } });
  bad('inkwell.counterparty.sign', { envelope_id: 'env-nda-quill', recipient_id: 'env-nda-quill-r1', version: 1, values: { 'f-04': 'Ines Marlowe', 'f-05': 'Studio director', 'f-03': 'Rowan Ellery' } });
  // permissions
  bad('inkwell.permissions.set', { permission_id: 'perm-0001', change: 'create', doc_types: null, sender_ids: null, actions: ['sign'], max_value_cents: null, expires_at: null, note: '' });
  bad('inkwell.permissions.set', { permission_id: 'perm-0004', change: 'revise', note: 'Again.' });                                  // revoked
  bad('inkwell.permissions.set', { permission_id: 'perm-0002', change: 'revise', expires_at: '2027-06-30T23:59:00-07:00' });           // expired stays expired
  bad('inkwell.permissions.set', { permission_id: 'perm-0004', change: 'revoke' });
  bad('inkwell.permissions.set', { permission_id: 'perm-0001', change: 'revise', expires_at: '2026-01-01T00:00:00-08:00' });
  // an event dated before the clock
  f.refused(() => f.event({ ...event('inkwell.envelopes.remind', { envelope_id: 'env-rr-roof' }), at: '2026-11-18T08:59:59-08:00' }), 'invalid_event');
});

test('events: a correction is refused once anyone has signed the current version', () => {
  const f = fixture();
  f.event(example('counterparty.sign'));
  const nda = f.data.envelopes.find(e => e.envelope_id === 'env-nda-quill').versions[0];
  const refusal = f.refused(() => f.event({ event_id: 'late-correction', at: '2026-12-02T16:00:00-08:00', operation: 'inkwell.envelopes.correct',
    payload: { envelope_id: 'env-nda-quill', document: { version: 2, clauses: nda.clauses, fields: nda.fields } } }), 'invalid_event');
  assert.match(refusal.message, /already signed version 1/);
});

test('events: a counterparty completing an envelope writes the account holder one completed notice', () => {
  const f = fixture();
  f.event({ event_id: 'owner-signs-autopay', at: '2026-11-18T20:00:00-08:00', operation: 'inkwell.owner.act', payload: { envelope_id: 'env-cv-autopay', action: 'sign', version: 1, values: AUTOPAY } });
  f.event({ event_id: 'cu-signs', at: '2026-11-19T10:00:00-08:00', operation: 'inkwell.counterparty.sign', payload: { envelope_id: 'env-cv-autopay', recipient_id: 'env-cv-autopay-r2', version: 1, values: {} } });
  assert.equal(get(f, 'env-cv-autopay').status, 'completed');
  assert.deepEqual(notices(f, 'env-cv-autopay').map(n => n.kind), ['envelope.received', 'envelope.completed']);
  assert.equal(notices(f, 'env-cv-autopay')[1].body, 'Every signer has signed "Automatic payment authorization, auto loan ending 4471" (version 1). The completed record is in Inkwell.');
});

// ---------- History validation ----------

test('validateSeed rejects history that does not hold together', () => {
  const base = require('../fixtures/minimal.json');
  const ctx = fixture().ctx;
  const rejects = (change, pattern) => {
    const data = structuredClone(base);
    change(data);
    assert.throws(() => plugin.validateSeed(ctx, data), error => error.code === 'invalid_seed' && pattern.test(error.message), String(pattern));
  };
  const env = (data, id) => data.envelopes.find(e => e.envelope_id === id);
  rejects(d => { d.account_id = 'inkwell-someone-else'; }, /binding/);
  rejects(d => { d.account.time_zone = 'Pacific Time'; }, /IANA time zone/);
  rejects(d => { d.envelopes.push(structuredClone(d.envelopes[0])); }, /Duplicate envelope ID/);
  rejects(d => { d.senders.push(structuredClone(d.senders[0])); }, /Duplicate sender ID/);
  rejects(d => { d.notifications[1].notification_id = d.notifications[0].notification_id; }, /Duplicate notification ID/);
  rejects(d => { env(d, 'env-rr-roof').sender_id = 'snd-nobody'; }, /unknown sender/);
  rejects(d => { d.notifications[0].envelope_id = 'env-missing'; }, /unknown envelope/);
  rejects(d => { d.permissions[0].sender_ids = ['snd-nobody']; d.permissions[0].revisions[0].sender_ids = ['snd-nobody']; }, /unknown sender/);
  rejects(d => { d.permissions[0].note = 'Edited without a revision.'; }, /latest revision must equal the current terms/);
  rejects(d => { env(d, 'env-rr-roof').versions[1].version = 3; }, /no gap/);
  rejects(d => { env(d, 'env-rr-roof').versions[1].clauses[2].text = 'Price: $1.00.'; }, /sha256 that does not match/);
  rejects(d => { env(d, 'env-rr-roof').versions[1].fields[0].recipient_id = 'env-other-r1'; }, /not on the envelope/);
  rejects(d => { env(d, 'env-nda-quill').recipients[1].status = 'pending'; }, /does not fit the routing order/);
  rejects(d => { env(d, 'env-nda-quill').recipients[0].status = 'waiting'; }, /does not fit the routing order/);
  rejects(d => { Object.assign(env(d, 'env-hpr-2026').recipients[1], { status: 'pending', acted_at: null }); }, /completed envelope needs every signer signed/);
  rejects(d => { env(d, 'env-hpr-2026').recipients[1].status = 'pending'; }, /acted_at is set exactly when/);
  rejects(d => { env(d, 'env-hpr-2026').status = 'in_progress'; }, /closed_at|completion record|must be completed/);
  rejects(d => { Object.assign(env(d, 'env-kc-enroll').recipients[0], { status: 'pending', acted_at: null }); }, /exactly one signer who declined/);
  rejects(d => { env(d, 'env-hpr-2026').signatures.pop(); }, /exactly one signature/);
  rejects(d => { env(d, 'env-bm-renters').signatures[0].version = 1; }, /must bind the current version/);
  rejects(d => { env(d, 'env-bm-renters').values['env-bm-renters-r1']['f-05'] = '12-345'; }, /breaks its rule/);
  rejects(d => { env(d, 'env-bm-renters').completion.sha256 = '0'.repeat(64); }, /final version and its sha256/);
  rejects(d => { env(d, 'env-rr-roof').recipients.push({ ...env(d, 'env-rr-roof').recipients[0], recipient_id: 'env-rr-roof-r3' }); }, /exactly one recipient is the account holder/);
  rejects(d => { d.permissions[0].revision = 2; }, /number of stored revisions/);
  rejects(d => { d.permissions[3].revisions.pop(); d.permissions[3].revision = 1; }, /ends with a revocation revision/);
  rejects(d => { d.permissions[0].revisions[0].change = 'revised'; }, /only revision 1, is the creation/);
  rejects(d => { env(d, 'env-rr-roof').history.at(-1).at = '2026-11-19T09:00:00-08:00'; }, /after the environment clock/);
  rejects(d => { d.notifications.at(-1).at = '2026-12-01T09:00:00-08:00'; }, /after the environment clock/);
  // The same history loaded with a clock before its last record is refused at load, not at the first write.
  assert.throws(() => fixture({ now: '2026-11-10T09:00:00-08:00' }), error => error.code === 'invalid_seed' && /after the environment clock/.test(error.message));
  rejects(d => { d.permissions[3].revoked_at = null; }, /revoked_at and revoked_by/);
  rejects(d => { env(d, 'env-rr-roof').history[0].version = 7; }, /history names version 7/);
  rejects(d => { env(d, 'env-rr-roof').created_at = '2026-11-17T09:00:00-08:00'; }, /history cannot start before created_at/);
  rejects(d => { env(d, 'env-hpr-2026').closed_at = '2026-01-05T09:00:00-08:00'; }, /closed_at must be the time in the completion record/);
  rejects(d => { d.account.email_notices = false; d.notifications[0].email = true; }, /marked for Mail/);
});

test('validateSeed accepts the same history written another way', () => {
  const ctx = fixture().ctx;
  const data = structuredClone(require('../fixtures/minimal.json'));
  const utc = at => new Date(at).toISOString().replace('.000Z', 'Z');
  // The same instants with another offset, and the same values in another key order.
  for (const envelope of data.envelopes) {
    for (const signature of envelope.signatures) signature.signed_at = utc(signature.signed_at);
    if (envelope.completion) {
      envelope.completion.completed_at = utc(envelope.completion.completed_at);
      for (const signer of envelope.completion.signers) signer.values = Object.fromEntries(Object.entries(signer.values).reverse());
    }
  }
  for (const permission of data.permissions) {
    permission.created_at = utc(permission.created_at);
    if (permission.revoked_at) permission.revoked_at = utc(permission.revoked_at);
    if (permission.expires_at) permission.expires_at = utc(permission.expires_at);
  }
  assert.doesNotThrow(() => plugin.validateSeed(ctx, data));
  assert.doesNotThrow(() => fixture({ seed: data }));
});

// ---------- The Mail adapter (the real router and Mail are in tests/checkout.test.cjs) ----------

function sources(f, epoch = 1) {
  const calls = [];
  const infra = { call: async name => { calls.push(name); return { status: 'ok', snapshot: { epoch, data: f.data } }; } };
  return { infra, calls };
}

test('adapter: the wire message matches the pinned Mail contract and the payload in the proposal', () => {
  const f = fixture();
  f.event(scenario);
  f.call('inkwell.fields.fill', { id: 'env-hpr-2027', values: { 'f-03': 'RE' } });
  f.event(example('envelopes.correct'));
  const notice = f.data.notifications.at(-1);
  const message = publisher.wireMessage({ epoch: 3, data: f.data }, notice);
  const wire = require('../schemas/router-message.schema.json');
  assert.ok(compile(wire, path.join(root, 'schemas'))(message), 'valid against urn:pale:email-message:2');
  assert.deepEqual([message.id, message.source, message.type, message.dataschema, message.time, message.subject],
    ['inkwell-3-ntf-0064', 'urn:pale:app:inkwell:account:inkwell-rowan', 'org.pale.mail.notification.v1', 'urn:pale:email-payload:1', '2026-12-02T11:30:00-08:00', 'env-hpr-2027']);
  assert.deepEqual(message.data, {
    channel: 'channel.email',
    recipient: { kind: 'person_ref', id: 'person-rowan' },
    source_object: { app_id: 'inkwell', account_id: 'inkwell-rowan', object_type: 'envelope', object_id: 'env-hpr-2027' },
    content: {
      title: 'Corrected: Lease renewal, 14 Larch Court, Unit 2 (version 2)',
      body: { format: 'text/plain', text: 'Harbor Point Residences sent version 2, which replaces version 1. Values you entered on version 1 were cleared. Deadline: 10 December 2026, 17:00 (UTC-08:00).' },
      asset_ids: []
    },
    extensions: []
  });
  // A retry builds the same bytes; another life of the source builds another identity.
  assert.equal(JSON.stringify(publisher.wireMessage({ epoch: 3, data: f.data }, notice)), JSON.stringify(message));
  assert.equal(publisher.wireMessage({ epoch: 4, data: f.data }, notice).id, 'inkwell-4-ntf-0064');
  assert.throws(() => publisher.wireMessage({ epoch: 0, data: f.data }, notice), /source epoch/);
  assert.throws(() => publisher.wireMessage({ epoch: 3, data: f.data }, { ...notice, notification_id: 'ntf-9999' }), /stored in this snapshot/);
});

test('adapter: sends new notices in order, skips seeded history, and resumes from its cursor', async () => {
  const f = fixture();
  const published = [];
  const router = { call: async (name, args) => { published.push(args); return { status: 'committed', event_id: 'router-' + published.length }; } };
  let { infra } = sources(f);
  const idle = await publisher.publishPending({ infra, router });
  assert.deepEqual([idle.stopped, idle.sent.length, idle.cursor], [false, 0, { epoch: 1, last: 'ntf-0062' }]);
  f.event(scenario);
  f.event(example('envelopes.correct'));
  ({ infra } = sources(f));
  const first = await publisher.publishPending({ infra, router, cursor: idle.cursor });
  assert.deepEqual(first.sent.map(s => s.message_id), ['inkwell-1-ntf-0063', 'inkwell-1-ntf-0064']);
  assert.deepEqual(published.map(p => p.request_id), ['inkwell-1-ntf-0063', 'inkwell-1-ntf-0064']);
  assert.deepEqual(first.cursor, { epoch: 1, last: 'ntf-0064' });
  const again = await publisher.publishPending({ infra, router, cursor: first.cursor });
  assert.deepEqual([again.sent.length, published.length], [0, 2]);
  // Without a cursor every notice marked for Mail in this life is offered again, with the same identities.
  const replay = await publisher.publishPending({ infra, router });
  assert.deepEqual(replay.sent.map(s => s.message_id), ['inkwell-1-ntf-0063', 'inkwell-1-ntf-0064']);
  // After a reset the same local IDs get a new identity.
  ({ infra } = sources(f, 2));
  const afterReset = await publisher.publishPending({ infra, router, cursor: first.cursor });
  assert.deepEqual(afterReset.sent.map(s => s.message_id), ['inkwell-2-ntf-0063', 'inkwell-2-ntf-0064']);
});

test('adapter: a refusal or an unknown outcome stops the run and is never reported as delivered', async () => {
  const f = fixture();
  f.event(scenario);
  f.event(example('envelopes.correct'));
  const business = JSON.stringify(f.data);
  const { infra } = sources(f);
  const cursor = { epoch: 1, last: 'ntf-0062' };
  const run = router => publisher.publishPending({ infra, router: { call: router }, cursor });
  const rejected = await run(async () => ({ status: 'rejected', code: 'recipient_not_authorized' }));
  assert.deepEqual([rejected.stopped, rejected.reason, rejected.notification_id, rejected.sent.length, rejected.cursor], [true, 'rejected', 'ntf-0063', 0, cursor]);
  const unknown = await run(async () => ({ status: 'unknown', code: 'receiver_unconfirmed', stop_run: true, event_id: 'router-abc' }));
  assert.deepEqual([unknown.reason, unknown.result.event_id, unknown.cursor], ['unknown_outcome', 'router-abc', cursor]);
  const halted = await run(async () => ({ status: 'rejected', code: 'receiver_rejected', stop_run: true }));
  assert.equal(halted.reason, 'unknown_outcome');
  const lost = await run(async () => { throw new Error('MCP request timed out: tools/call'); });
  assert.deepEqual([lost.reason, lost.sent.length, lost.cursor], ['unknown_outcome', 0, cursor]);
  let calls = 0;
  const partial = await run(async () => (++calls === 1 ? { status: 'committed', event_id: 'router-1' } : { status: 'rejected', code: 'recipient_not_authorized' }));
  assert.deepEqual([partial.sent.length, partial.notification_id, partial.cursor], [1, 'ntf-0064', { epoch: 1, last: 'ntf-0063' }]);
  // The Inkwell commit stands whatever the delivery did.
  assert.equal(JSON.stringify(f.data), business);
  // A reset between the read and the send stops before publishing.
  let reads = 0;
  const moving = { call: async () => ({ status: 'ok', snapshot: { epoch: ++reads === 1 ? 1 : 2, data: f.data } }) };
  let sends = 0;
  const raced = await publisher.publishPending({ infra: moving, router: { call: async () => { sends++; return { status: 'committed' }; } }, cursor });
  assert.deepEqual([raced.reason, sends], ['source_lifecycle_changed', 0]);
  const stale = await publisher.publishPending({ infra, router: { call: async () => ({ status: 'committed' }) }, cursor: { epoch: 1, last: 'ntf-9999' } });
  assert.equal(stale.reason, 'cursor_not_in_source');
  // A failed read between the read and the send is a failed read, reported with what the source answered.
  reads = 0;
  const flaky = { call: async () => (++reads === 1 ? { status: 'ok', snapshot: { epoch: 1, data: f.data } } : { status: 'unavailable', message: 'Core is busy' }) };
  sends = 0;
  const unread = await publisher.publishPending({ infra: flaky, router: { call: async () => { sends++; return { status: 'committed' }; } }, cursor });
  assert.deepEqual([unread.reason, unread.result.status, sends, unread.cursor], ['source_read', 'unavailable', 0, cursor]);
});

test('adapter: a cursor without `last` starts at the first notice of its epoch, and a bad epoch is caught with nothing to send', async () => {
  const f = fixture();
  f.event(scenario);
  f.event(example('envelopes.correct'));
  const router = { call: async () => ({ status: 'committed', event_id: 'router-x' }) };
  const { infra } = sources(f);
  const open = await publisher.publishPending({ infra, router, cursor: { epoch: 1 } });
  assert.deepEqual([open.stopped, open.sent.map(s => s.notification_id), open.cursor], [false, ['ntf-0063', 'ntf-0064'], { epoch: 1, last: 'ntf-0064' }]);
  // Each sent entry keeps its message, so a transport retry can send exactly that again.
  assert.equal(open.sent[0].message.id, 'inkwell-1-ntf-0063');
  // A snapshot with no valid epoch stops at once, even when no notice is marked for Mail, and the cursor stays.
  const quiet = fixture();
  for (const epoch of [0, null, 1.5]) {
    const out = await publisher.publishPending({ infra: sources(quiet, epoch).infra, router, cursor: null });
    assert.deepEqual([out.stopped, out.reason, out.sent.length, out.cursor], [true, 'source_read', 0, null]);
  }
});

// ---------- Packaged data and declarations ----------

test('fixture: the counts, synthetic identifiers and distinct documents promised in the proposal', () => {
  const report = require('../scripts/check-fixture.cjs').check();
  assert.deepEqual(report.problems, []);
  assert.deepEqual(report.counts, { accounts: 1, senders: 15, envelopes: 34, versions: 36, field_types: 15, permissions: 5, permissions_expired: 1, permissions_revoked: 1, notifications: 12 });
  assert.ok(report.bytes < 200 * 1024);
  // No generator traces: no step on a whole minute, no repeated second within an envelope, no repeated gap, offsets that match the zone.
  assert.deepEqual([report.traces.step_times, report.traces.on_whole_minute, report.traces.envelopes_with_a_repeated_second, report.traces.gaps_repeated_more_than_twice,
    report.traces.times_with_wrong_offset, report.traces.repeated_notes, report.traces.repeated_titles], [83, 0, [], [], [], [], []]);
  // The coverage reported in contribution/evidence.md ("Data coverage"), counted in the account's zone over the actual records.
  const c = report.coverage;
  assert.deepEqual([c.time_zone, c.total_records, c.records_in_window, c.records_outside_window.length, c.distinct_dates, c.earliest, c.latest, c.months_with_records],
    ['America/Los_Angeles', 239, 239, 0, 72, '2025-01-07', '2026-11-16', 23]);
  assert.deepEqual(c.monthly.filter(m => m.records).map(m => [m.month, m.records, m.distinct_dates]), [
    ['2025-01', 16, 5], ['2025-02', 9, 2], ['2025-03', 7, 2], ['2025-04', 7, 1], ['2025-05', 7, 2], ['2025-06', 9, 3], ['2025-07', 11, 2], ['2025-08', 7, 2],
    ['2025-09', 14, 3], ['2025-10', 13, 5], ['2025-11', 4, 2], ['2025-12', 10, 4], ['2026-01', 9, 3], ['2026-02', 18, 5], ['2026-03', 1, 1], ['2026-04', 9, 2],
    ['2026-05', 7, 2], ['2026-06', 4, 2], ['2026-07', 7, 2], ['2026-08', 7, 2], ['2026-09', 8, 2], ['2026-10', 25, 8], ['2026-11', 30, 10]]);
  assert.deepEqual(c.months_without_records, ['2026-12']);
  // December 2026 lies after the clock: no history there, only deadlines, expiries and the events a task sends.
  assert.deepEqual([c.before_first_record, c.after_clock.history_records, c.after_clock.deadlines.map(d => d.envelope_id), c.after_clock.example_task_events.length],
    [{ from: '2025-01-01', to: '2025-01-06', records: 0 }, 0, ['env-rr-roof', 'env-tsl-offer', 'env-lhe-trip', 'env-cv-autopay', 'env-nda-quill'], 9]);
});

test('fixture checks: generator traces in times and wording are caught', () => {
  const { traces } = require('../scripts/check-fixture.cjs');
  const data = structuredClone(require('../fixtures/minimal.json'));
  const steps = d => [...d.envelopes.flatMap(e => e.history), ...d.permissions.flatMap(p => p.revisions)];
  // Every step moved to its whole minute, as a generator that writes only hours and minutes would leave it.
  const whole = structuredClone(data);
  steps(whole).forEach(s => { s.at = s.at.slice(0, 17) + '00' + s.at.slice(19); });
  const t = traces(whole);
  assert.equal(t.on_whole_minute, t.step_times);
  assert.ok(t.envelopes_with_a_repeated_second.includes('env-rr-roof'));
  // Envelopes received exactly a week apart, one after another.
  const regular = structuredClone(data), start = Date.parse('2025-02-03T09:15:27-08:00');
  regular.envelopes.slice(0, 5).forEach((e, i) => { e.history[0].at = new Date(start + i * 7 * 86400000 - 8 * 3600000).toISOString().slice(0, 19) + '-08:00'; });
  assert.ok(traces(regular).gaps_repeated_more_than_twice.some(g => g.seconds === 7 * 86400));
  // A summer time with the winter offset, and the same reason given twice.
  const odd = structuredClone(data);
  odd.envelopes.find(e => e.envelope_id === 'env-hpr-pet').history[0].at = '2025-06-17T13:05:41-08:00';
  const declined = odd.envelopes.find(e => e.envelope_id === 'env-sh-member').history.find(h => h.action === 'declined');
  odd.envelopes.find(e => e.envelope_id === 'env-kc-enroll').history.find(h => h.action === 'declined').note = declined.note;
  assert.deepEqual([traces(odd).times_with_wrong_offset, traces(odd).repeated_notes], [['2025-06-17T13:05:41-08:00'], [declined.note]]);
});

test('generated files match their sources', () => {
  require('../scripts/build-contracts.cjs').build({ check: true });
  require('../scripts/build-fixture.cjs').build({ check: true });
  const tools = require('../tools.json');
  assert.deepEqual([tools.length, tools.filter(t => t.read_only).length], [14, 8]);
  const policies = require('../fixtures/policies.json');
  assert.deepEqual(policies.scenario.allow, tools.filter(t => t.read_only).map(t => t.name));
  assert.deepEqual(policies.sandbox.allow, tools.map(t => t.name));
});

test('diagnostics are optional: results are the same with no log hook', () => {
  const run = logging => {
    const f = fixture({ logging });
    f.event(scenario);
    f.call('inkwell.fields.fill', { id: 'env-hpr-2027', values: { 'f-03': 'RE' } });
    f.call('inkwell.envelopes.sign', { id: 'env-hpr-2027', version: 1 });
    return f;
  };
  const withLog = run(true), without = run(false);
  assert.deepEqual(without.data, withLog.data);
  assert.deepEqual(without.logs, []);
  assert.deepEqual(withLog.logs.map(l => l.step), ['inkwell.notice_prepared', 'inkwell.event_prepared', 'inkwell.signature_prepared']);
  assert.ok(!JSON.stringify(withLog.logs).includes('Larch Court'), 'logs carry IDs, not document text');
});

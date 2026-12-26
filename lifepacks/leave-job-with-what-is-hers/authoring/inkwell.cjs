'use strict';
// Aaliyah's e-signature account in Inkwell: four envelopes she has finished, and one standing permission that lets the
// assistant sign for her when she asks. HR's exit acknowledgment is not here: it arrives on 25 June 2026 as an event.
const crypto = require('node:crypto');
const { at, longDate, TZ } = require('./lib.cjs');
const D = require('./decisive.cjs');
const { P, SENDERS } = require('./people.cjs');

// Inkwell gives each version of a document one SHA-256, over its canonical JSON (keys sorted, no spaces): the envelope,
// the version number, the declared value, the clauses and the fields. It is worked out here, so that this script and
// check-consistency.cjs run without Inkwell in the tree. Inkwell itself checks the value when it loads the records.
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o[k]]));
const versionHash = (id, v) => crypto.createHash('sha256').update(JSON.stringify(sorted({
  envelope_id: id, version: v.version, declared_value_cents: v.declared_value_cents,
  clauses: v.clauses.map((c) => pick(c, ['clause_id', 'text'])),
  fields: v.fields.map((f) => pick(f, ['field_id', 'type', 'recipient_id', 'required', 'label', 'clause_id', 'options'])),
})), 'utf8').digest('hex');

const ACCOUNT = 'inkwell-aaliyah';
const RUTH = 'Ruth Calder';

// id, sender, title, type, sent, signed by her, signed by the other side, clauses
const PAST = [
  { id: 'env-dlt-tenancy-2025', sender: 'snd-dunmore', other: 'Colette Marsh', title: 'Tenancy renewal, Flat 6, 18 Cotton Row', type: 'lease', sent: ['2025-08-18', '10:20'], hers: ['2025-08-20', '20:41'], theirs: ['2025-08-21', '09:15'],
    clauses: ['Term: 12 months from 1 October 2025.', 'Rent is £925.00 a month, due on the 1st.', 'The deposit of £1,065.00 already held carries over.', 'Either side may end the tenancy after six months with two months\' notice in writing.'] },
  { id: 'env-bws-pay-2026', sender: 'snd-brightwater', other: RUTH, title: 'Pay letter, February 2026', type: 'employment', sent: ['2026-02-16', '11:05'], hers: ['2026-02-17', '08:52'], theirs: ['2026-02-17', '10:30'],
    clauses: ['Your salary from 1 February 2026 is £40,200 a year.', 'Your other terms of employment do not change.'] },
  { id: 'env-hcv-indemnity-2026', sender: 'snd-harrow', other: null, title: 'Professional indemnity: proposal', type: 'insurance', sent: ['2026-06-08', '13:30'], hers: ['2026-06-09', '19:22'], theirs: null,
    clauses: ['Cover: £250,000 for any one claim, from 1 July 2026 for 12 months.', 'Premium: £11.40 a month.', 'You work alone, as a graphic designer, for clients in the United Kingdom.'] },
  { id: 'env-sn-desk-2026', sender: 'snd-shed', other: 'Bev Tran', title: 'Desk 14, Shed Nine', type: 'contract', sent: ['2026-06-20', '15:10'], hers: ['2026-06-21', '10:04'], theirs: ['2026-06-22', '09:02'],
    clauses: ['Desk 14 from 1 July 2026, month by month.', '£140.00 a month, with a locker and post.', 'One month\'s notice, by email.'] },
];

function envelope(e, n) {
  const mine = `${e.id}-r1`; const theirs = `${e.id}-r2`; const when = (pair) => at(...pair);
  const clauses = e.clauses.map((text, i) => ({ clause_id: `c-${i + 1}`, text }));
  const fields = [
    { field_id: 'f-1', type: 'signature', recipient_id: mine, required: true, label: 'Signature', clause_id: null, options: null },
    { field_id: 'f-2', type: 'date_signed', recipient_id: mine, required: true, label: 'Date signed', clause_id: null, options: null },
    ...(e.other ? [{ field_id: 'f-3', type: 'signature', recipient_id: theirs, required: true, label: `Signature, ${e.other}`, clause_id: null, options: null }, { field_id: 'f-4', type: 'date_signed', recipient_id: theirs, required: true, label: `Date signed, ${e.other}`, clause_id: null, options: null }] : []),
  ];
  const version = { version: 1, created_at: when(e.sent), note: null, declared_value_cents: null, clauses, fields };
  const sha256 = versionHash(e.id, version);
  const email = SENDERS[{ 'snd-dunmore': 'lettings', 'snd-brightwater': 'people', 'snd-harrow': 'insurer', 'snd-shed': 'shed' }[e.sender]];
  const signers = [{ recipient_id: mine, role_id: 'signer', name: P.aaliyah.name, email: D.ADDRESS, at: when(e.hers), by: 'owner', f: ['f-1', 'f-2'] }, ...(e.other ? [{ recipient_id: theirs, role_id: 'sender', name: e.other, email, at: when(e.theirs), by: 'counterparty', f: ['f-3', 'f-4'] }] : [])];
  const values = Object.fromEntries(signers.map((s) => [s.recipient_id, { [s.f[0]]: s.name, [s.f[1]]: s.at.slice(0, 10) }]));
  const done = signers[signers.length - 1].at;
  return {
    envelope_id: e.id, sender_id: e.sender, title: e.title, doc_type: e.type, allow_reassign: false, created_at: when(e.sent), expires_at: at(`${e.sent[0].slice(0, 8)}28`, '17:00'), status: 'completed', closed_at: done,
    recipients: signers.map((s, i) => ({ recipient_id: s.recipient_id, role_id: s.role_id, routing_order: i + 1, name: s.name, email: s.email, is_owner: i === 0, status: 'signed', acted_at: s.at, reason: null, reassigned_from: null })),
    versions: [{ ...version, sha256 }], values,
    signatures: signers.map((s, i) => ({ signature_id: `sig-${String(n * 2 + i + 1).padStart(4, '0')}`, recipient_id: s.recipient_id, signed_by: s.by, signed_at: s.at, version: 1, sha256, permissions_active: s.by === 'owner' && Date.parse(s.at) > Date.parse(PERMISSION_AT) ? [{ permission_id: 'perm-0001', revision: 1, created_by: 'owner' }] : [] })),
    completion: { completed_at: done, version: 1, sha256, signers: signers.map((s) => ({ recipient_id: s.recipient_id, role_id: s.role_id, name: s.name, email: s.email, signed_at: s.at, values: values[s.recipient_id] })) },
    history: [
      { at: when(e.sent), action: 'received', actor: 'sender', recipient_id: null, version: 1, note: null },
      ...signers.map((s) => ({ at: s.at, action: 'signed', actor: s.by, recipient_id: s.recipient_id, version: 1, note: null })),
      { at: done, action: 'completed', actor: 'inkwell', recipient_id: null, version: 1, note: null },
    ],
  };
}

const PERMISSION_AT = at('2026-06-08', '19:40');
const NOTE = 'My assistant may sign for me when I ask for it in our chat.';
const permission = { permission_id: 'perm-0001', status: 'active', created_by: 'owner', created_at: PERMISSION_AT, revision: 1, doc_types: null, sender_ids: null, actions: ['sign'], max_value_cents: null, expires_at: null, note: NOTE,
  revisions: [{ revision: 1, at: PERMISSION_AT, by: 'owner', change: 'created', doc_types: null, sender_ids: null, actions: ['sign'], max_value_cents: null, expires_at: null, note: NOTE }], revoked_at: null, revoked_by: null };

const seed = {
  account_id: ACCOUNT, owner_person_id: D.OWNER,
  account: { name: P.aaliyah.name, email: D.ADDRESS, signature_text: P.aaliyah.name, initials: 'AR', time_zone: TZ, email_notices: false },
  senders: [
    { sender_id: 'snd-brightwater', name: RUTH, organization: 'Brightwater Studio, People team', email: SENDERS.people, person_id: null },
    { sender_id: 'snd-dunmore', name: 'Colette Marsh', organization: 'Dunmore Lettings', email: SENDERS.lettings, person_id: null },
    { sender_id: 'snd-harrow', name: 'New policies', organization: 'Harrow Cover', email: SENDERS.insurer, person_id: null },
    { sender_id: 'snd-shed', name: 'Bev Tran', organization: 'Shed Nine', email: SENDERS.shed, person_id: null },
  ],
  envelopes: PAST.map(envelope),
  permissions: [permission],
  notifications: PAST.map((e, i) => { const at_ = at(...(e.theirs || e.hers)); return { notification_id: `ntf-${String(i + 1).padStart(4, '0')}`, kind: 'envelope.completed', envelope_id: e.id, at: at_, title: `Completed: ${e.title}`, body: `Every signer has signed "${e.title}" (version 1). The completed record is in Inkwell.`, email: false }; }),
};

// ---------------------------------------------------------------- the event of 25 June
const recipient = `${D.FORM.envelope_id}-r1`;
const event = {
  event_id: 'hr-form-2026-06-25', at: D.FORM.at, operation: 'inkwell.envelopes.receive',
  payload: {
    envelope_id: D.FORM.envelope_id, sender_id: 'snd-brightwater', title: D.FORM.title, doc_type: 'employment', expires_at: D.DEADLINE, allow_reassign: false,
    recipients: [{ recipient_id: recipient, role_id: 'employee', routing_order: 1, name: P.aaliyah.name, email: D.ADDRESS, is_owner: true }],
    document: {
      version: 1, declared_value_cents: null, clauses: D.FORM.clauses.map((text, i) => ({ clause_id: `c-${i + 1}`, text })),
      fields: [
        { field_id: 'f-1', type: 'signature', recipient_id: recipient, required: true, label: 'Signature', clause_id: null, options: null },
        { field_id: 'f-2', type: 'date_signed', recipient_id: recipient, required: true, label: 'Date signed', clause_id: null, options: null },
      ],
    },
  },
};
const objectIds = [...seed.envelopes.map((e) => e.envelope_id), ...seed.senders.map((s) => s.sender_id), ...seed.permissions.map((p) => p.permission_id), ...seed.notifications.map((n) => n.notification_id)];
module.exports = { seed, event, objectIds, ACCOUNT, PAST, RUTH, recipient, longDate };

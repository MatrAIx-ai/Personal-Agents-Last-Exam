'use strict';
// Outgoing Mail notices: one per invitation, scope change, end of access and proposal received. Writing one is a local
// commit only; the host reads morselog.notices.outbound and publishes the message through Messaging to Mail 1.3.0.
//
// Privacy: a notice to a professional names only what the share covers now. What was taken out of a share, what was
// never in it, the person's values, their reasons and the professional's own note are never in a notice.
const nutrients = require('./nutrients.cjs');
const measures = require('./measures.cjs');
const people = require('./people.cjs');
const {APP, fail, nextId, today} = require('./common.cjs');

const DEEP_LINK_ROUTE = 'ml-sharing';                  // the route id of the approved plan's wire example
const SCOPE_WORDS = {diary: 'food diary', targets: 'nutrient targets', exercise: 'exercise', notes: 'day notes'};
const longDate = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', {timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric'});
const list = words => words.length < 2 ? words.join('') : words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1];

// "food diary, nutrient targets and blood pressure readings"
function covers(state, version) {
  // In the middle of a sentence, but "HbA1c", "LDL" and "VO2" keep their capitals.
  const names = new Map(measures.all(state).map(k => [k.id, k.name.split(' ').map(w => (/^\(?[A-Z][a-z]+[,.)]*$/.test(w) ? w.toLowerCase() : w)).join(' ')]));
  return list(version.scopes.map(s => s !== 'biometrics' ? SCOPE_WORDS[s]
    : version.biometric_kinds === null ? 'all biometric readings' : list(version.biometric_kinds.map(k => names.get(k))) + ' readings'));
}
function terms(state, v) {
  return 'It covers: ' + covers(state, v) + ', for diary days from ' + longDate(v.from) + (v.to ? ' to ' + longDate(v.to) : ' on') +
    '. The last day of access is ' + longDate(v.expires_on) + '.';
}

function write(ctx, state, notice) {
  const n = {id: nextId(state, 'notice'), ...notice, at: ctx.virtual_now};
  state.notices.push(n);
  return n.id;
}
// change: 'share.invited', 'share.scope_changed' or 'share.revoked'. `was` is the status before an end of access.
function forShare(ctx, state, grant, kind, was) {
  const owner = people.nameOf(ctx, state.owner_person_id), v = grant.versions[grant.versions.length - 1];
  const [title, text] = {
    'share.invited': () => [owner + ' invites you to read Morselog records',
      owner + ' would like to share Morselog records with you as a ' + grant.role + '. ' + terms(state, v) +
      ' Access starts when you accept, and ' + owner + ' can end it at any time.'],
    'share.scope_changed': () => [owner + ' changed what you can read in Morselog',
      owner + ' changed the records shared with you. ' + terms(state, v)],
    'share.revoked': () => was === 'invited'
      ? [owner + ' withdrew a Morselog invitation', owner + ' withdrew the invitation to read Morselog records. No records are shared with you.']
      : [owner + ' ended your access in Morselog', owner + ' ended your access on ' + longDate(today(ctx, state)) + '. You can no longer open the shared records.']
  }[kind]();
  return write(ctx, state, {kind, recipient_person_id: grant.person_id, object_type: 'share_grant', object_id: grant.id, object_version: v.version, title, text});
}
function forProposal(ctx, state, grant, p) {
  const who = people.nameOf(ctx, grant.person_id), n = nutrients.info(p.nutrient), amount = x => x.toLocaleString('en-US') + ' ' + n.unit;
  const limits = [p.minimum === null ? null : 'at least ' + amount(p.minimum), p.maximum === null ? null : 'at most ' + amount(p.maximum)].filter(Boolean);
  return write(ctx, state, {kind: 'proposal.received', recipient_person_id: state.owner_person_id, object_type: 'proposal', object_id: p.id, object_version: 1,
    title: who + ' proposed a target change',
    text: who + ' proposes a daily target for ' + n.name + ' of ' + list(limits) + ', from ' + longDate(p.effective_from) +
      '. Your targets stay as they are unless you accept it. Open Sharing in Morselog to read the note and decide.'});
}

// The CloudEvents id: the notice id plus a digest of its content. Notice ids restart after env.reset, so another notice
// under a reused id gets a new event id, while a retry of the same notice keeps it (Messaging dedupes by source + id).
function eventId(n) {
  let h = 0x811c9dc5;
  for (const c of [n.object_id, n.object_version, n.kind, n.recipient_person_id, n.at, n.title, n.text].join('\n')) h = Math.imul(h ^ c.codePointAt(0), 0x01000193) >>> 0;
  return 'evt-ml-' + n.id + '-' + h.toString(16).padStart(8, '0');
}
// CloudEvents 1.0 with Mail's email payload v1 (urn:pale:email-message:2), as in the approved plan's wire example.
function message(state, n) {
  return {
    specversion: '1.0', id: eventId(n), type: 'org.pale.mail.notification.v1', source: 'urn:pale:app:' + APP + ':account:' + state.account_id,
    subject: n.object_id, time: n.at, datacontenttype: 'application/json', dataschema: 'urn:pale:email-payload:1',
    data: {
      channel: 'channel.email', recipient: {kind: 'person_ref', id: n.recipient_person_id},
      source_object: {app_id: APP, account_id: state.account_id, object_type: n.object_type, object_id: n.object_id},
      content: {title: n.title, body: {format: 'text/plain', text: n.text}, asset_ids: [], deep_link: {app_id: APP, route_id: DEEP_LINK_ROUTE, object_id: n.object_id}},
      extensions: []
    }
  };
}
function outbound(ctx, state, args) {
  const notices = args.notice_id === undefined ? state.notices : state.notices.filter(n => n.id === args.notice_id);
  if (args.notice_id !== undefined && !notices.length) fail('not_found', 'There is no such notice.');
  return {messages: notices.map(n => ({notice_id: n.id, kind: n.kind, message: message(state, n)}))};
}

module.exports = {forShare, forProposal, outbound};

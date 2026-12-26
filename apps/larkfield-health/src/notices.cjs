'use strict';
const { nextId, byId, money, lowerFirst } = require('./util.cjs');
const { ms, toIso, localParts } = require('./time.cjs');
const { inForceAt } = require('./authority.cjs');

const BODY_LIMIT = 20000;
const TITLES = {
  'notice.eob_available': 'Explanation of benefits available', 'notice.info_requested': 'Information requested', 'notice.claim_denied': 'Claim denied',
  'notice.pa_decision': 'Prior authorization decision', 'notice.appeal_received': 'Appeal received', 'notice.appeal_info_requested': 'Appeal information requested',
  'notice.appeal_decision': 'Appeal decision', 'notice.appeal_window_closing': 'Appeal window closing', 'notice.decision_overdue': 'Decision overdue',
};
const REASONS = { out_of_network: 'out of network', prior_auth_missing: 'no prior authorization', other_party_liable: 'another party is liable', missing_information: 'information was not provided' };
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const day = date => { const [y, m, d] = date.split('-').map(Number); return MONTHS[m - 1] + ' ' + d + ', ' + y; };
function moment(iso) {
  const t = ms(iso), p = localParts(t), weekday = WEEKDAYS[new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay()];
  return weekday + ', ' + day(p.date) + ', ' + ((p.hour + 11) % 12 + 1) + ':' + String(p.minute).padStart(2, '0') + (p.hour < 12 ? ' AM ' : ' PM ') + (toIso(t).endsWith('-04:00') ? 'EDT' : 'EST');
}
const units = n => n + (n === 1 ? ' unit' : ' units');
const windowOf = (data, type, id) => data.windows.find(w => w.target.type === type && w.target.id === id) || null;

const personOf = (data, id) => byId(data.members, 'member_id', id).name;
const providerOf = (data, id) => byId(data.providers, 'provider_id', id).name;
const serviceOf = (data, id) => lowerFirst(byId(data.services, 'service_id', id).description);
const listed = items => (items.length < 2 ? items.join('') : items.slice(0, -1).join(items.slice(0, -1).some(x => x.includes(',')) ? '; ' : ', ') + ' and ' + items[items.length - 1]);
const dated = (data, line) => serviceOf(data, line.service_id) + ' on ' + day(line.service_date);
function visitOf(data, claim, lines) {
  const dates = lines.map(l => l.service_date).sort(), first = dates[0], last = dates[dates.length - 1];
  return personOf(data, claim.member_id) + '\'s ' + listed([...new Set(lines.map(l => serviceOf(data, l.service_id)))]) + ' at ' + providerOf(data, claim.provider_id) + (first === last ? ' on ' + day(first) : ' from ' + day(first) + ' to ' + day(last));
}
const authorizationOf = (data, pa) => 'prior authorization for ' + personOf(data, pa.member_id) + '\'s ' + serviceOf(data, pa.service_id) + ' (requested by ' + providerOf(data, pa.provider_id) + ')';
const linesOf = (claim, ids) => claim.lines.filter(l => ids.includes(l.line_id));
function deniedTarget(data, target, lineIds) {
  if (target.type === 'pa') return 'the denied ' + authorizationOf(data, byId(data.pas, 'pa_id', target.id));
  const claim = byId(data.claims, 'claim_id', target.id);
  return 'the denied claim for ' + visitOf(data, claim, linesOf(claim, lineIds));
}
const appealOf = (data, a) => (a.expedited ? 'expedited appeal of ' : 'appeal of ') + deniedTarget(data, a.target, a.lines);

function recipients(data, memberId, at) {
  const t = ms(at), m = byId(data.members, 'member_id', memberId);
  const people = new Set([memberId, ...m.guardian_ids]);
  for (const g of data.grants) if (g.member_id === memberId && inForceAt(g, t)) people.add(g.grantee_id);
  return [...people].sort();
}

function clip(text, limit) {
  if (text.length <= limit) return text;
  let out = '';
  for (const ch of text) { if (out.length + ch.length > limit - 1) break; out += ch; }
  return out + '…';
}

function notify(data, kind, subject, memberId, at, body, fields) {
  const stamp = toIso(ms(at)), added = [];
  for (const p of recipients(data, memberId, stamp)) {
    const n = { notice_id: nextId(data, 'n'), kind, recipient_id: p, subject: { ...subject }, member_id: memberId, at: stamp, title: TITLES[kind], body: clip(body, BODY_LIMIT), fields: structuredClone(fields) };
    data.notices.push(n);
    added.push(n);
  }
  return added;
}

const total = (eob, key) => eob.lines.reduce((sum, l) => sum + l[key], 0);

function eobAvailable(data, claim, eob, at) {
  const cost = total(eob, 'member_cost_cents'), paid = total(eob, 'plan_paid_cents');
  const body = (eob.version === 1 ? 'The' : 'Version ' + eob.version + ' of the') + ' explanation of benefits for ' + visitOf(data, claim, claim.lines) + ' is available: member cost ' + money(cost) + ', plan paid ' + money(paid) + '.';
  return notify(data, 'notice.eob_available', { type: 'claim', id: claim.claim_id }, claim.member_id, at, body, { claim_id: claim.claim_id, eob_version: eob.version, member_cost_cents: cost, plan_paid_cents: paid });
}

function infoRequested(data, request, at) {
  const claim = byId(data.claims, 'claim_id', request.claim_id);
  const question = request.type === 'accident' ? 'this service resulted from an accident' : personOf(data, claim.member_id) + ' has other coverage for plan year ' + request.plan_year;
  const body = 'The claim for ' + visitOf(data, claim, linesOf(claim, [request.line_id])) + ' needs an answer on whether ' + question + '. Answer before ' + moment(request.expires_at) + '; an unanswered request can lead to a denial for missing information.';
  return notify(data, 'notice.info_requested', { type: 'info_request', id: request.info_request_id }, claim.member_id, at, body, { claim_id: claim.claim_id, line_id: request.line_id, type: request.type, expires_at: request.expires_at });
}

function claimDenied(data, claim, eob, at) {
  const denied = eob.lines.filter(l => l.status === 'denied'), w = windowOf(data, 'claim', claim.claim_id);
  const body = personOf(data, claim.member_id) + '\'s claim from ' + providerOf(data, claim.provider_id) + ' has denied services: ' + denied.map(l => dated(data, byId(claim.lines, 'line_id', l.line_id)) + ' (' + REASONS[l.reason] + ')').join(', ') + '. An appeal can be filed before ' + moment(w.ends_at) + '.';
  return notify(data, 'notice.claim_denied', { type: 'claim', id: claim.claim_id }, claim.member_id, at, body, { claim_id: claim.claim_id, denied_lines: denied.map(l => l.line_id), window_ends_at: w.ends_at });
}

function paDecision(data, pa, at) {
  const head = 'The ' + authorizationOf(data, pa) + ' was ';
  const a = pa.approved;
  let body;
  if (a === null) { const w = windowOf(data, 'pa', pa.pa_id); body = head + 'denied.' + (w ? ' An appeal can be filed before ' + moment(w.ends_at) + '.' : ''); }
  else body = head + 'approved: ' + units(a.units) + ', valid ' + day(a.valid_from) + ' to ' + day(a.valid_until) + '.' + (pa.status === 'expired' ? ' That validity has already ended.' : '');
  return notify(data, 'notice.pa_decision', { type: 'pa', id: pa.pa_id }, pa.member_id, at, body,
    { pa_id: pa.pa_id, status: pa.status, units: a ? a.units : null, valid_from: a ? a.valid_from : null, valid_until: a ? a.valid_until : null });
}

function appealBody(data, kind, a) {
  const appeal = appealOf(data, a), head = 'The ' + appeal;
  if (kind === 'notice.appeal_received') return head + ' was received; a decision is due by ' + moment(a.due_at) + '.';
  if (kind === 'notice.appeal_info_requested') return 'The plan asked for more information on the ' + appeal + ': "' + a.info_requests[a.info_requests.length - 1].text + '". The decision is still due by ' + moment(a.due_at) + '.';
  if (a.status === 'upheld') return head + ' was upheld; the denial stands.';
  if (a.target.type === 'pa') return head + ' was overturned: ' + units(a.outcome.units) + ', valid until ' + day(a.outcome.valid_until) + '.';
  const part = a.outcome.lines.length < a.lines.length ? ' for ' + linesOf(byId(data.claims, 'claim_id', a.target.id), a.outcome.lines).map(l => dated(data, l)).join(', ') : '';
  return head + ' was overturned' + part + '; a new explanation of benefits was issued.';
}

function appealNotice(data, kind, appeal, at) {
  return notify(data, kind, { type: 'appeal', id: appeal.appeal_id }, appeal.member_id, at, appealBody(data, kind, appeal), { appeal_id: appeal.appeal_id, target: { ...appeal.target }, status: appeal.status, due_at: appeal.due_at });
}

function windowClosing(data, w, at) {
  const pa = w.target.type === 'pa', eob = pa ? null : data.eobs.find(e => e.claim_id === w.target.id && e.version === 1);
  const memberId = (pa ? byId(data.pas, 'pa_id', w.target.id) : byId(data.claims, 'claim_id', w.target.id)).member_id;
  const body = 'The appeal window for ' + deniedTarget(data, w.target, pa ? null : eob.lines.filter(l => l.status === 'denied').map(l => l.line_id)) + ' closes on ' + moment(w.ends_at) + '.';
  return notify(data, 'notice.appeal_window_closing', { type: w.target.type, id: w.target.id }, memberId, at, body, { target: { ...w.target }, window_ends_at: w.ends_at });
}

function decisionOverdue(data, type, rec, at) {
  const body = 'The decision on the ' + (type === 'pa' ? authorizationOf(data, rec) : appealOf(data, rec)) + ' was due by ' + moment(rec.due_at) + ' and is overdue.';
  return notify(data, 'notice.decision_overdue', { type, id: type === 'pa' ? rec.pa_id : rec.appeal_id }, rec.member_id, at, body, { due_at: rec.due_at });
}

module.exports = { TITLES, BODY_LIMIT, recipients, notify, eobAvailable, infoRequested, claimDenied, paDecision, appealNotice, windowClosing, decisionOverdue };

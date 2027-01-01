'use strict';
// Sharing with a professional: grants (invited -> active -> revoked, invited -> declined, active -> expired) with a
// version per change of scope, the preview of what the professional sees, and the target changes they propose.
// Expiry is never stored: it is worked out from the virtual clock when a grant is read.
const measures = require('./measures.cjs');
const nutrients = require('./nutrients.cjs');
const notices = require('./notices.cjs');
const people = require('./people.cjs');
const targets = require('./targets.cjs');
const {preview} = require('./preview.cjs');
const {fail, copy, nextId, idNumber, isDate, requireDate, today, log} = require('./common.cjs');

const latest = grant => grant.versions[grant.versions.length - 1];
const isOpen = status => status === 'invited' || status === 'active';
// The last day of access is included. An invitation nobody answered by then has expired too.
const statusOn = (grant, date) => isOpen(grant.status) && latest(grant).expires_on < date ? 'expired' : grant.status;
const newestFirst = (key) => (a, b) => Date.parse(b[key]) - Date.parse(a[key]) || (a.id < b.id ? 1 : -1);

function findGrant(state, id) {
  const g = state.grants.find(x => x.id === id);
  if (!g) fail('not_found', 'There is no such share.');
  return g;
}
const head = (ctx, state, g) => ({id: g.id, person: people.person(ctx, g.person_id), role: g.role, status: statusOn(g, today(ctx, state)),
  ...(({created_at: _at, ...terms}) => copy(terms))(latest(g))});
function shareView(ctx, state, g) {
  return {...head(ctx, state, g), invited_at: g.invited_at, responded_at: g.responded_at, revoked_at: g.revoked_at, versions: copy(g.versions),
    notices: state.notices.filter(n => n.object_type === 'share_grant' && n.object_id === g.id).map(({id, kind, title, text, at}) => ({id, kind, title, text, at}))};
}

// ---- terms of a share ----
function checkTerms(ctx, state, t) {
  requireDate(t.from, 'first day'); requireDate(t.expires_on, 'last day of access');
  if (t.to !== null) requireDate(t.to, 'last diary day');
  if (t.to !== null && t.to < t.from) fail('invalid_date_range', 'The shared days end before they start.');
  if (t.expires_on < today(ctx, state)) fail('invalid_date_range', 'The last day of access is already past.');
  if (t.expires_on < t.from) fail('invalid_date_range', 'Access would end before the first shared day.');
  if (!t.scopes.includes('biometrics')) {
    if (t.biometric_kinds) fail('invalid_arguments', 'Kinds of readings can be chosen only when readings are shared.');
    return {...t, scopes: [...new Set(t.scopes)], biometric_kinds: null};
  }
  // Which readings are shared is always said, so weight or a lab value is never shared by leaving it out.
  if (t.biometric_kinds === undefined) fail('invalid_arguments', 'Say which kinds of readings to share, or that all of them are shared.');
  if (t.biometric_kinds) for (const kind of t.biometric_kinds) measures.find(state, kind);
  return {...t, scopes: [...new Set(t.scopes)], biometric_kinds: t.biometric_kinds && [...new Set(t.biometric_kinds)]};
}
const version = (n, t, at) => ({version: n, scopes: t.scopes, biometric_kinds: t.biometric_kinds, from: t.from, to: t.to, expires_on: t.expires_on, created_at: at});

// ---- shares ----
function list(ctx, state) {
  return {today: today(ctx, state), shares: [...state.grants].sort(newestFirst('invited_at')).map(g => shareView(ctx, state, g)), people: people.others(ctx, state),
    biometric_kinds: measures.all(state).map(m => ({id: m.id, name: m.name})), research_opt_in: state.settings.research_opt_in};
}
function invite(ctx, state, args) {
  people.requireOther(ctx, state, args.person_id);
  const now = today(ctx, state);
  if (state.grants.some(g => g.person_id === args.person_id && isOpen(statusOn(g, now)))) {
    fail('grant_exists', 'This person already has an invited or active share. Change that share instead.');
  }
  const terms = checkTerms(ctx, state, {scopes: args.scopes, biometric_kinds: args.biometric_kinds, from: args.from, to: args.to ?? null, expires_on: args.expires_on});
  const g = {id: nextId(state, 'grant'), person_id: args.person_id, role: args.role, status: 'invited', invited_at: ctx.virtual_now, responded_at: null,
    revoked_at: null, versions: [version(1, terms, ctx.virtual_now)]};
  state.grants.push(g);
  const notice_id = notices.forShare(ctx, state, g, 'share.invited');
  log(ctx, 'morselog.share_invited', {record_id: g.id, notice_id});
  return {share: shareView(ctx, state, g), notice_id};
}
function openGrant(ctx, state, id) {
  const g = findGrant(state, id), status = statusOn(g, today(ctx, state));
  if (!isOpen(status)) fail('invalid_state', 'This share is ' + status + ', so it can no longer change. Invite the person again to share with them.');
  return g;
}
function updateScope(ctx, state, args) {
  const g = openGrant(ctx, state, args.grant_id), now = latest(g), keep = key => (args[key] === undefined ? now[key] : args[key]);
  const scopes = keep('scopes'), had = now.scopes.includes('biometrics');
  const terms = checkTerms(ctx, state, {scopes, from: keep('from'), to: keep('to'), expires_on: keep('expires_on'),
    // Kinds carry over only from a version that shared biometrics; adding the scope has to name them.
    biometric_kinds: args.biometric_kinds !== undefined ? args.biometric_kinds : had && scopes.includes('biometrics') ? now.biometric_kinds : undefined});
  const sorted = t => JSON.stringify({...t, scopes: [...t.scopes].sort(), biometric_kinds: t.biometric_kinds && [...t.biometric_kinds].sort(), version: 0, created_at: 0});
  const next = version(now.version + 1, terms, ctx.virtual_now);
  if (sorted(next) === sorted(now)) fail('invalid_arguments', 'This would change nothing about the share.');
  g.versions.push(next);
  const notice_id = notices.forShare(ctx, state, g, 'share.scope_changed');
  log(ctx, 'morselog.share_changed', {record_id: g.id, version: next.version, notice_id});
  return {share: shareView(ctx, state, g), notice_id};
}
function revoke(ctx, state, args) {
  const g = openGrant(ctx, state, args.grant_id), was = g.status;
  g.status = 'revoked';
  g.revoked_at = ctx.virtual_now;
  const notice_id = notices.forShare(ctx, state, g, 'share.revoked', was);
  log(ctx, 'morselog.share_revoked', {record_id: g.id, notice_id});
  return {share: shareView(ctx, state, g), notice_id};
}
const previewShare = (ctx, state, args) => preview(ctx, state, head(ctx, state, findGrant(state, args.grant_id)), args);

// ---- proposals ----
function findProposal(state, id) {
  const p = state.proposals.find(x => x.id === id);
  if (!p) fail('not_found', 'There is no such proposal.');
  return p;
}
const laterOf = (a, b) => (a > b ? a : b);
function proposalView(ctx, state, p, plan) {
  const g = findGrant(state, p.grant_id), info = nutrients.info(p.nutrient), now = today(ctx, state), created = state.target_versions.find(v => v.id === p.target_version_id);
  const starts_on = created ? created.effective_from : p.status === 'pending' ? laterOf(p.effective_from, now) : p.effective_from;
  const row = p.status === 'pending' ? plan(starts_on).rows.find(r => r.nutrient === p.nutrient) : null;
  return {...copy(p), person: people.person(ctx, g.person_id), role: g.role, grant_status: statusOn(g, now), nutrient_name: info.name, unit: info.unit, starts_on,
    current: row && {target: row.target, minimum: row.minimum, maximum: row.maximum}};
}
function proposals(ctx, state, args) {
  const plan = targets.planner(state);
  return {today: today(ctx, state), proposals: state.proposals.filter(p => args.status === undefined || p.status === args.status).sort(newestFirst('received_at'))
    .map(p => proposalView(ctx, state, p, plan))};
}
function pending(state, id) {
  const p = findProposal(state, id);
  if (p.status !== 'pending') fail('invalid_state', 'This proposal was already ' + p.status + '.');
  return p;
}
function decide(ctx, p, status, note) {
  Object.assign(p, {status, decided_at: ctx.virtual_now, decision_note: note ?? null});
}
// Accepting makes the proposed limits the professional's own. They start on the proposed date, or today if it has
// passed, so days already judged keep their targets.
function accept(ctx, state, args) {
  const p = pending(state, args.proposal_id), from = laterOf(p.effective_from, today(ctx, state));
  const sides = Object.fromEntries(['minimum', 'maximum'].filter(side => p[side] !== null).map(side => [side, p[side]]));
  const row = targets.forDate(state, from).rows.find(r => r.nutrient === p.nutrient), min = sides.minimum ?? row.minimum, max = sides.maximum ?? row.maximum;
  if (min !== null && max !== null && min > max) fail('invalid_range', 'The minimum would be above the maximum now in effect. Change that target first, or decline the proposal.');
  // A version already planned for a later date must not quietly loosen the limit just accepted.
  for (const v of state.target_versions) for (const [side, value] of Object.entries(sides)) {
    const planned = v.effective_from > from ? v.nutrients[p.nutrient]?.[side] : undefined;
    if (planned !== undefined && v.set_by === 'self' && (planned === null || (side === 'minimum' ? planned < value : planned > value))) {
      fail('invalid_range', 'Your target planned from ' + v.effective_from + ' would loosen this limit. Change that target first, or decline the proposal.');
    }
  }
  const v = {id: nextId(state, 'target_version'), effective_from: from, created_at: ctx.virtual_now, set_by: 'professional', reason: p.note || null,
    override: false, energy: null, macros: null, nutrients: {[p.nutrient]: {...sides, set_by: 'professional', override: false}}};
  state.target_versions.push(v);
  decide(ctx, p, 'accepted', args.note);
  p.target_version_id = v.id;
  log(ctx, 'morselog.proposal_accepted', {record_id: p.id, target_version_id: v.id});
  return {proposal: proposalView(ctx, state, p), target_version: copy(v)};
}
function decline(ctx, state, args) {
  const p = pending(state, args.proposal_id);
  decide(ctx, p, 'declined', args.note);
  log(ctx, 'morselog.proposal_declined', {record_id: p.id});
  return {proposal: proposalView(ctx, state, p)};
}

// ---- events ----
// A professional's answer moves an invitation; it sends no Mail.
const answer = status => (ctx, state, event) => {
  const g = findGrant(state, event.payload.grant_id), now = statusOn(g, today(ctx, state));
  if (now !== 'invited') fail('grant_not_invited', 'This share is ' + now + ', so its invitation can no longer be answered.');
  Object.assign(g, {status, responded_at: ctx.virtual_now});
  log(ctx, 'morselog.share_answered', {record_id: g.id, status, event_id: event.event_id});
  return state;
};
function receiveProposal(ctx, state, event) {
  const e = event.payload, g = findGrant(state, e.grant_id), info = nutrients.info(e.nutrient);
  if (statusOn(g, today(ctx, state)) !== 'active') fail('invalid_state', 'Only a professional with an active share can propose a target change.');
  if (Object.values(state).some(list => Array.isArray(list) && list.some(r => r.id === e.proposal_id))) fail('invalid_event', 'The proposal ID is already in use.');
  if (!isDate(e.effective_from)) fail('invalid_event', 'effective_from is not a calendar date.');
  if (!e.minimum && !e.maximum) fail('invalid_event', 'A proposal needs a minimum or a maximum.');
  for (const limit of [e.minimum, e.maximum]) if (limit && limit.unit !== info.unit) fail('invalid_event', 'Limits for this nutrient are given in ' + info.unit + '.');
  if (e.minimum && e.maximum && e.minimum.value > e.maximum.value) fail('invalid_range', 'The proposed minimum is above the proposed maximum.');
  const p = {id: e.proposal_id, grant_id: g.id, nutrient: e.nutrient, minimum: e.minimum?.value ?? null, maximum: e.maximum?.value ?? null, effective_from: e.effective_from,
    note: e.note, received_at: ctx.virtual_now, status: 'pending', decided_at: null, decision_note: null, target_version_id: null};
  state.counters.proposal = Math.max(state.counters.proposal, idNumber('proposal', p.id) ?? 0);
  state.proposals.push(p);
  const notice_id = notices.forProposal(ctx, state, g, p);
  log(ctx, 'morselog.proposal_received', {record_id: p.id, grant_id: g.id, notice_id, event_id: event.event_id});
  return state;
}

// ---- seed and state checks ----
function validate(state, {bad, ctx}) {
  const grants = new Map(state.grants.map(g => [g.id, g])), shared = new Map(state.proposals.map(p => [p.id, p]));
  const versions = new Map(state.target_versions.map(v => [v.id, v])), kinds = new Set(measures.all(state).map(m => m.id));
  const open = new Set(), now = ctx && today(ctx, state);
  for (const g of state.grants) {
    const label = 'Share ' + g.id;
    if (g.person_id === state.owner_person_id) bad(label + ' is with the account owner.');
    if (ctx && !ctx.binding.people.some(p => p.person_id === g.person_id)) bad(label + ' is with a person who is not in the binding.');
    if ((g.status === 'revoked') !== (g.revoked_at !== null)) bad(label + ': only a revoked share has revoked_at.');
    if (g.status === 'invited' ? g.responded_at !== null : g.status !== 'revoked' && g.responded_at === null) bad(label + ': responded_at does not fit its status.');
    g.versions.forEach((v, i) => {
      if (v.version !== i + 1) bad(label + ' versions must be numbered 1, 2, 3, ...');
      if (![v.from, v.expires_on, v.to ?? v.from].every(isDate) || v.from > v.expires_on || (v.to !== null && v.to < v.from)) bad(label + ' v' + v.version + ' has invalid dates.');
      if (new Set(v.scopes).size !== v.scopes.length) bad(label + ' v' + v.version + ' repeats a scope.');
      if (v.biometric_kinds && !v.scopes.includes('biometrics')) bad(label + ' v' + v.version + ' limits biometrics it does not share.');
      for (const kind of v.biometric_kinds || []) if (!kinds.has(kind)) bad(label + ' v' + v.version + ' names an unknown biometric kind.');
    });
    if (now && isOpen(statusOn(g, now))) {
      if (open.has(g.person_id)) bad('Two open shares are with the same person.');
      open.add(g.person_id);
    }
  }
  for (const p of state.proposals) {
    const label = 'Proposal ' + p.id;
    if (!grants.has(p.grant_id)) bad(label + ' refers to an unknown share.');
    if (p.nutrient === 'energy' || (p.minimum === null && p.maximum === null) || (p.minimum !== null && p.maximum !== null && p.minimum > p.maximum)) bad(label + ' has no valid limit.');
    if (!isDate(p.effective_from)) bad(label + ' has an invalid effective date.');
    if ((p.status === 'pending') !== (p.decided_at === null)) bad(label + ': only a decided proposal has decided_at.');
    if (p.status === 'accepted' ? versions.get(p.target_version_id)?.set_by !== 'professional' : p.target_version_id !== null) bad(label + ' must name the target version its acceptance made, and only then.');
  }
  const sent = new Set();
  for (const n of state.notices) {
    const g = grants.get(n.object_type === 'proposal' ? shared.get(n.object_id)?.grant_id : n.object_id), key = [n.kind, n.object_id, n.object_version].join(' ');
    if (!g || (n.object_type === 'proposal') !== (n.kind === 'proposal.received')) bad('Notice ' + n.id + ' refers to an unknown record.');
    if (n.recipient_person_id !== (n.object_type === 'proposal' ? state.owner_person_id : g.person_id)) bad('Notice ' + n.id + ' goes to the wrong person.');
    if (sent.has(key)) bad('Two notices report the same change of ' + n.object_id + '.');
    sent.add(key);
  }
}

module.exports = {
  reads: {'shares.list': list, 'shares.preview': previewShare, 'proposals.list': proposals, 'notices.outbound': notices.outbound, 'account.get': people.account},
  writes: {'shares.invite': invite, 'shares.update_scope': updateScope, 'shares.revoke': revoke, 'proposals.accept': accept, 'proposals.decline': decline},
  events: {'share.accepted': answer('active'), 'share.declined': answer('declined'), 'proposal.received': receiveProposal},
  validate
};

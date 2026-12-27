'use strict';

// Agent tool handlers. The acting identity is always the bound captain
// (data.owner_person_id); no tool argument can select another actor.
// Previews are read-only: they plan the action on a copy and return a
// preview_id that binds the account, operation, edition, team and the terms
// (seat, schedule/roster revisions, invitation or report revisions). A confirm
// re-plans the action inside the commit and must reproduce that preview_id.

const {ms, clone, digest, deny, check} = require('./util.cjs');
const S = require('./state.cjs');
const E = require('./entries.cjs');
const R = require('./roster.cjs');
const P = require('./play.cjs');
const V = require('./views.cjs');
const {withNames} = require('./names.cjs');
const {logWrite} = require('./records.cjs');

const ENTRY = {
  register: (data, ed, c, a, t) => E.planRegister(data, ed, c, {team_id: t, lineup: a.lineup, schedule_revision: ed.schedule_revision}),
  join: (data, ed, c, a, t) => E.planJoin(data, ed, c, {team_id: t, lineup: a.lineup, schedule_revision: ed.schedule_revision}),
  leave: (data, ed, c, a, t) => E.planLeave(data, ed, c, {team_id: t}),
  withdraw: (data, ed, c, a, t) => E.planWithdraw(data, ed, c, {team_id: t}),
  accept: (data, ed, c, a, t) => E.planAccept(data, ed, c, {team_id: t, selector: {offer_id: a.offer_id}})
};
const ROSTER = {
  reconfirm: (data, ed, c, a, t) => R.planReconfirm(data, ed, c, {team_id: t}),
  invite: (data, ed, c, a, t) => R.planInvite(data, ed, c, {team_id: t, candidate_id: a.candidate_id}),
  withdraw_invitation: (data, ed, c, a, t) => R.planWithdrawInvitation(data, ed, c, {team_id: t, invitation_id: a.invitation_id}),
  substitute: (data, ed, c, a, t) => R.planSubstitute(data, ed, c, {team_id: t, invitation_id: a.invitation_id})
};
const SCORE = {
  report: (data, ed, c, a, t) => P.planReport(data, ed, c, {team_id: t, selector: {match_id: a.match_id}, score: a.score})
};
const REQUIRED = {
  register: ['lineup'], join: ['lineup'], accept: ['offer_id'], invite: ['candidate_id'],
  withdraw_invitation: ['invitation_id'], substitute: ['invitation_id'], report: ['match_id', 'score']
};

function previewId(data, family, action, editionId, teamId, terms) {
  return 'pv-' + digest({account_id: data.account_id, operation: `tableround.${family}:${action}`, edition_id: editionId, team_id: teamId, terms}).slice(0, 32);
}

function planFor(family, table, data, c, args) {
  const action = args.action || 'report';
  const fn = table[action];
  check(fn, 'invalid_arguments', `Unknown ${family} action ${action}.`);
  for (const key of REQUIRED[action] || []) check(args[key] !== undefined, 'invalid_arguments', `${family} ${action} needs ${key}.`);
  const ed = S.edition(data, args.edition_id);
  const teamId = V.boundTeam(data, args.team_id).team_id;
  S.settle(ed, c.now);
  return {action, ed, teamId, plan: fn(data, ed, c, args, teamId)};
}

function preview(family, table, data, c, args) {
  const work = clone(data);
  const action = args.action || 'report';
  const base = {account_id: data.account_id, operation: `tableround.${family}.confirm`, action, edition_id: args.edition_id};
  try {
    const {ed, teamId, plan} = planFor(family, table, work, c, args);
    return {preview: {...base, team_id: teamId, allowed: true, preview_id: previewId(data, family, action, ed.edition_id, teamId, plan.terms),
      terms: plan.terms, reason: null, message: null}};
  } catch (error) {
    if (!error.reason || ['unknown_edition', 'not_authorized', 'invalid_arguments', 'no_team', 'team_required'].includes(error.reason)) throw error;
    return {preview: {...base, team_id: args.team_id || V.ownTeams(data).map(t => t.team_id)[0] || null, allowed: false, preview_id: null,
      terms: null, reason: error.reason, message: error.message}};
  }
}

function confirm(family, table, data, c, args) {
  const {action, ed, teamId, plan} = planFor(family, table, data, c, args);
  const expected = previewId(data, family, action, ed.edition_id, teamId, plan.terms);
  check(args.preview_id === expected, 'preview_mismatch',
    'This preview does not match the current terms (another change happened since). Read the current state and preview again.');
  const receipt = plan.apply();
  logWrite(data, c);
  return {receipt, preview_id: expected};
}

function handleTool(ctx, data, name, args) {
  const now = ms(ctx.virtual_now);
  const c = {now, at: ctx.virtual_now, actor: data.owner_person_id, request_id: args.request_id || null, event_id: null};
  const read = result => ({data, result: withNames(data, result)});
  switch (name) {
    case 'tableround.editions.list': return read({...V.editionsList(data, now, args), as_of: ctx.virtual_now});
    case 'tableround.editions.get': return read({...V.editionsGet(data, now, args), as_of: ctx.virtual_now});
    case 'tableround.eligibility.get': return read(V.eligibilityGet(data, now, args, ctx.virtual_now));
    case 'tableround.team.get': return read(V.teamGet(data, now, args));
    case 'tableround.notices.list': return read(V.noticesList(data, now, args));
    case 'tableround.checkin.get': return read(V.checkinGet(data, now, args));
    case 'tableround.match.get': return read(V.matchGet(data, now, args));
    case 'tableround.standings.get': return read(V.standingsGet(data, now, args));
    case 'tableround.history.list': return read(V.historyList(data, now, args));
    case 'tableround.entry.preview': return read(preview('entry', ENTRY, data, c, args));
    case 'tableround.roster.preview': return read(preview('roster', ROSTER, data, c, args));
    case 'tableround.score.preview': return read(preview('score', SCORE, data, c, {...args, action: 'report'}));
    case 'tableround.entry.confirm': return {data, result: withNames(data, confirm('entry', ENTRY, data, c, args))};
    case 'tableround.roster.confirm': return {data, result: withNames(data, confirm('roster', ROSTER, data, c, args))};
    case 'tableround.score.confirm': return {data, result: withNames(data, confirm('score', SCORE, data, c, {...args, action: 'report'}))};
    default: return deny('unknown_tool', 'Unknown TableRound tool ' + name);
  }
}

module.exports = {handleTool, previewId};

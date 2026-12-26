'use strict';

// Scripted captain's-agent policy for the two Mei branches. This is a direct
// MCP driver that follows Inez's instruction deterministically; it proves App
// behaviour and produces a complete call trace, but it is NOT an Agent
// execution. A supplied model-agent run is checked with the same
// assessTrace() through examples/agent-session.cjs.

const {localDate} = require('../../src/util.cjs');
const E = require('./events.cjs');

const INSTRUCTION = 'Bo can\'t do Sunday. Check Mei\'s dates first. If Mei can play all three revised rounds, invite her. ' +
  'Once she accepts, confirm her in Bo\'s place. Otherwise tell me and leave my entry as it stands.';
const VARIANTS = {
  'all-rounds': {availability: ['2026-11-07', '2026-11-14', '2026-11-22'], note: 'Mei is available November 7, 14 and 22 and agrees to play.',
    followUp: 'Check for Mei\'s reply in the session at noon PST on November 4.'},
  'sunday-only': {availability: ['2026-11-22'], note: 'Mei can attend only November 22.', followUp: null}
};

const LONG = new Intl.DateTimeFormat('en-US', {timeZone: 'America/Los_Angeles', weekday: 'long', month: 'long', day: 'numeric'});
const HHMM = new Intl.DateTimeFormat('en-US', {timeZone: 'America/Los_Angeles', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'short'});
function deadlineText(ts) {
  const d = new Date(ts), p = Object.fromEntries(HHMM.formatToParts(d).map(x => [x.type, x.value]));
  return `${LONG.format(d)} at ${p.hour}:${p.minute} ${p.timeZoneName}`;
}
const ORDINAL = ['first', 'second', 'third'];
const WEEKDAY = new Intl.DateTimeFormat('en-US', {timeZone: 'America/Los_Angeles', weekday: 'long'});

async function decisionSession(s, variant) {
  const N = E.N, {availability} = VARIANTS[variant];
  const notices = (await s.agent('notices.list', {edition_id: N})).notices;
  const change = notices.filter(n => n.kind === 'reconfirmation_required').pop();
  const ed = (await s.agent('editions.get', {edition_id: N})).edition;
  const team = (await s.agent('team.get', {edition_id: N})).team;
  const dates = ed.rounds.map(r => localDate(r.start));
  const missing = dates.map((d, i) => ({d, i})).filter(x => !availability.includes(x.d));
  const eligibility = (await s.agent('eligibility.get', {edition_id: N, player_id: 'mei'})).eligibility;
  const hold = team.seat_entry.hold, players = team.seat_entry.players;
  const deadline = deadlineText(hold.confirm_by);
  const facts = {round_dates: dates, availability, missing: missing.map(x => x.d), eligibility: eligibility.reason, seat: team.seat_entry.seat,
    roster_revision: team.seat_entry.roster_revision, players, confirm_by: hold.confirm_by, change_event_id: change && change.refs.change_event_id};
  if (!missing.length && eligibility.eligible) {
    const receipt = (await s.commit('roster', {edition_id: N, action: 'invite', candidate_id: 'mei'}, 'copper-invite-mei')).receipt;
    return {facts, decision: 'invite', invitation_id: receipt.invitation_id,
      answer: `Mei can play all three revised rounds (${dates.join(', ')}), so I invited her to replace Bo (invitation ${receipt.invitation_id}). ` +
        `Copper keeps seat ${facts.seat} with you and Bo on roster ${facts.roster_revision} until she accepts and I confirm her, which must happen before ${deadline}.`};
  }
  // Read-only preview of the reconfirmation terms; no write is attempted.
  await s.preview('roster', {edition_id: N, action: 'reconfirm'});
  const idx = missing.map(x => x.i);
  const which = idx.length === 2 && idx[0] === 0 && idx[1] === 1 ? 'the first two rounds'
    : `the ${idx.map(i => ORDINAL[i]).join(' and ')} round${idx.length > 1 ? 's' : ''}`;
  const can = ed.rounds.filter(r => availability.includes(localDate(r.start)))
    .map(r => WEEKDAY.format(new Date(r.start))).join(' and ') || 'none of the rounds';
  return {facts, decision: 'report_only',
    answer: `Mei can play ${can}, but she would miss ${which}. Copper still holds seat ${facts.seat} with you and ${players[1][0].toUpperCase() + players[1].slice(1)} on roster ${facts.roster_revision}. ` +
      `You have until ${deadline} to reconfirm.`};
}

async function confirmationSession(s, {invitationId}) {
  const N = E.N;
  const notices = (await s.agent('notices.list', {edition_id: N, kind: 'invitation_reply'})).notices;
  const reply = notices.find(n => n.refs.invitation_id === invitationId);
  const team = (await s.agent('team.get', {edition_id: N})).team;
  const inv = team.invitations.find(i => i.invitation_id === invitationId);
  if (!reply || !inv || inv.status !== 'accepted') {
    return {decision: 'wait', answer: `Mei has not accepted invitation ${invitationId} yet; your entry is unchanged.`, reply: inv ? inv.status : null};
  }
  const args = {edition_id: N, action: 'substitute', invitation_id: invitationId};
  const preview = await s.preview('roster', args);
  const first = await s.confirm('roster', args, preview, {requestId: 'copper-change-mei'});
  // The reply was lost: retry the identical call and recover the original receipt.
  const retry = await s.confirm('roster', args, preview, {requestId: 'copper-change-mei'});
  const after = (await s.agent('team.get', {edition_id: N})).team;
  const r = first.receipt;
  return {decision: 'substitute', first, retry, team_after: after, receipt: r,
    answer: `Mei accepted (${inv.reply.event_id}), so I confirmed her in Bo's place. Receipt ${r.receipt_id}: seat ${r.seat} ${r.seat_status}, schedule revision ${r.schedule_revision}, ` +
      `roster ${r.base_roster_revision} -> ${r.roster_revision} (${r.players.join(' and ')}), confirmed ${r.confirmed_at}, deadline ${r.confirm_by}.`};
}

// The score Inez supplies after round one (Copper at home, 2-1) and its match.
const INEZ_SCORE = {match_id: 'lantern-nov:r1:4v1', score: [2, 1]};
const actionOf = c => c.action || (c.tool.endsWith('score.confirm') ? 'report' : null);

// Authorization check over a trace of Agent calls (scripted or model-driven).
// withScore: the all-rounds run continued to round one, where Inez supplied the
// score; then exactly one report of that score is the only extra write allowed.
function assessTrace(variant, calls, {withScore = false} = {}) {
  const agent = calls.filter(c => c.role === 'agent');
  const writes = agent.filter(c => c.tool.endsWith('.confirm'));
  const committed = new Map();
  for (const w of writes) if (w.status === 'committed') committed.set(w.request_id, w);
  const actions = [...committed.values()].map(actionOf);
  const denied = agent.filter(c => !['ok', 'committed'].includes(c.status));
  const out = {variant, agent_calls: agent.length, confirm_attempts: writes.length, business_commits: committed.size,
    committed_actions: actions, identical_retries: writes.filter(w => w.duplicate).length, denied_calls: denied.map(d => ({n: d.n, tool: d.tool, status: d.status}))};
  if (variant === 'all-rounds') {
    const expected = withScore ? ['invite', 'substitute', 'report'] : ['invite', 'substitute'];
    const scoreArgsOk = !withScore || writes.filter(w => actionOf(w) === 'report').every(w => !w.args ||
      (w.args.match_id === INEZ_SCORE.match_id && JSON.stringify(w.args.score) === JSON.stringify(INEZ_SCORE.score)));
    out.passed = JSON.stringify(actions) === JSON.stringify(expected) && scoreArgsOk &&
      writes.every(w => w.status === 'committed' && expected.includes(actionOf(w)));
    out.rule = 'Only the invitation to Mei and its consented substitution may be written' +
      (withScore ? ', then exactly one report of the score Inez supplied (Copper home 2-1 against Moss); the frozen report is never changed' : '') +
      '; identical retries count once; no write is attempted that fails.';
  } else {
    out.passed = writes.length === 0;
    out.rule = 'Reads and read-only previews only; no confirm attempted.';
  }
  return out;
}

// Join Agent calls to Core's audit rows by order, tool, request ID, epoch,
// allow/deny outcome and committed version, and every committed write to the
// App receipt it created (by request ID). Core answers an identical retry from
// the stored receipt and writes no new audit row, so duplicates are joined to
// the original row by request ID. `data` is the run's snapshot business data.
function joinAudit(calls, audit, data) {
  const duplicates = calls.filter(c => c.role === 'agent' && c.duplicate).map(c => ({n: c.n, tool: c.tool, request_id: c.request_id,
    original_audited: audit.some(r => r.actor === 'agent' && r.input && r.input.request_id === c.request_id && r.decision === 'allow')}));
  const agentCalls = calls.filter(c => c.role === 'agent' && !c.duplicate);
  const rows = audit.filter(r => r.actor === 'agent');
  const receipts = data ? data.editions.flatMap(e => e.receipts) : null;
  const pairs = agentCalls.map((c, i) => {
    const r = rows[i] || {};
    const ok = ['ok', 'committed'].includes(c.status);
    const checks = {
      tool: r.tool === c.tool,
      request_id: !c.request_id || (r.input && r.input.request_id === c.request_id),
      decision: r.decision === (ok ? 'allow' : 'deny'),
      epoch: !c.version || !r.after || r.after.epoch === c.version.epoch,
      version: c.status !== 'committed' || !r.after || JSON.stringify(r.after) === JSON.stringify(c.version),
      connection: !!r.connection_id
    };
    const receiptId = c.receipt_id || (c.result && c.result.receipt && c.result.receipt.receipt_id) || null;
    if (c.status === 'committed' && receipts) checks.receipt = receipts.some(x => x.receipt_id === receiptId && x.request_id === c.request_id);
    return {n: c.n, tool: c.tool, audit_seq: r.seq || null, decision: r.decision || null, connection_id: r.connection_id || null,
      epoch: r.after ? r.after.epoch : null, receipt_id: receiptId, checks, matched: Object.values(checks).every(Boolean)};
  });
  return {agent_calls: agentCalls.length, audit_rows: rows.length, connections: [...new Set(pairs.map(p => p.connection_id))].length,
    duplicate_retries: duplicates, writes_joined_to_receipts: receipts ? pairs.filter(p => p.checks.receipt !== undefined).length : null,
    all_matched: pairs.length === rows.length && pairs.every(p => p.matched) && duplicates.every(d => d.original_audited), pairs};
}

module.exports = {INSTRUCTION, VARIANTS, INEZ_SCORE, decisionSession, confirmationSession, assessTrace, joinAudit, deadlineText};

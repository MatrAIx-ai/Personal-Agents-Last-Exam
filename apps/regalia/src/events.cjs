'use strict';
// Infra events: what committee members, the Graduate Office, the chair and the format reviewer do. The Task decides
// their timing; Core applies them at event.at through env.apply_event, and a rejected event changes nothing, the clock included.
const {fail, ms, find, touch, nextId, log} = require('./util.cjs');
const rules = require('./rules.cjs');
const time = require('./time.cjs');
const views = require('./views.cjs');
const notices = require('./notices.cjs');
const {short} = require('./operations.cjs');

const RESULT_LABEL = {passed: 'passed', passed_with_revisions: 'passed with revisions', failed: 'not passed'};

const handlers = {
  'regalia.member.responded'(ctx, data, payload) {
    const proposal = find(data, 'proposals', payload.proposal_id, 'Committee proposal');
    if (payload.member_id !== proposal.chair_id && !proposal.member_ids.includes(payload.member_id)) {
      fail('not_found', payload.member_id + ' is not on committee proposal ' + proposal.id + '.');
    }
    if (proposal.status !== 'proposed') fail('invalid_transition', 'Proposal ' + proposal.id + ' is ' + proposal.status + '; responses are recorded only while it waits for the office.');
    proposal.responses.push({member_id: payload.member_id, response: payload.response, at: ctx.virtual_now});
    touch(ctx, proposal, 'member_' + payload.response, payload.member_id);
  },

  'regalia.office.committee_decided'(ctx, data, payload) {
    const now = ctx.virtual_now;
    const proposal = find(data, 'proposals', payload.proposal_id, 'Committee proposal');
    if (proposal.status !== 'proposed') fail('invalid_transition', 'Proposal ' + proposal.id + ' is ' + proposal.status + ' and cannot be decided.');
    if (payload.decision === 'approved') {
      const lock = views.lock(data, now);
      if (lock.locked) fail('committee_locked', 'The committee is locked from ' + lock.since + ' for defense ' + lock.defense_id + '; the office cannot approve a new committee.');
      const previous = views.inForce(data);
      if (previous) {
        previous.status = 'superseded';
        touch(ctx, previous, 'superseded', 'Replaced by ' + proposal.id);
      }
    }
    proposal.status = payload.decision;
    proposal.decided_at = now;
    proposal.decision_reason = payload.reason ?? null;
    touch(ctx, proposal, payload.decision, payload.reason);
    const names = views.proposal(data, proposal);
    const list = names.chair_name + ' (chair), ' + names.members.map(m => m.name + (m.external ? ' (external)' : '')).join(', ');
    notices.record(ctx, data, 'committee_decided', proposal.id, payload.decision === 'approved' ? 'Your committee is approved' : 'Your committee proposal was not approved',
      (payload.decision === 'approved' ? 'The Graduate Office approved your committee: ' + list + '.' : 'The Graduate Office did not approve your committee proposal (' + list + ').') +
      (payload.reason ? ' Note from the office: ' + payload.reason : ''));
  },

  'regalia.chair.delay_decided'(ctx, data, payload) {
    const now = ctx.virtual_now, zone = views.zoneOf(data);
    const delay = find(data, 'delays', payload.delay_id, 'Delay request');
    if (delay.status !== 'requested') fail('invalid_transition', 'Delay request ' + delay.id + ' is ' + delay.status + ' and cannot be decided.');
    const defense = find(data, 'defenses', delay.defense_id, 'Defense request');
    let text;
    if (payload.decision === 'approved') {
      if (payload.until === undefined) fail('invalid_input', 'An approval gives the new due time in until.');
      const derived = views.derivedDeadline(data, defense);
      if (!time.onWholeMinute(payload.until) || ms(payload.until) <= derived) fail('invalid_input', 'until must be a whole minute after the deadline ' + views.fmt(data, derived) + '.');
      const limit = views.delayLimit(data, defense);
      if (ms(payload.until) > limit) fail('delay_too_long', 'A delay runs at most to ' + views.fmt(data, limit) + '.');
      delay.until = time.format(zone, ms(payload.until));
      text = 'Your chair approved a delay. The committee copy is now due by ' + time.clock(zone, delay.until) + ' on ' + short(time.localDate(zone, delay.until)) + '.';
    } else {
      if (payload.until !== undefined) fail('invalid_input', 'A declined delay has no until.');
      text = 'Your chair declined the delay. The committee copy is due by ' + views.fmt(data, views.copyDeadline(data, defense)).slice(11, 16) + ' on ' +
        short(time.localDate(zone, views.copyDeadline(data, defense))) + '.';
    }
    delay.status = payload.decision;
    delay.decided_at = now;
    touch(ctx, delay, payload.decision);
    notices.record(ctx, data, 'delay_decided', delay.id, payload.decision === 'approved' ? 'Delay approved for your committee copy' : 'Delay declined for your committee copy', text);
  },

  'regalia.format.reviewed'(ctx, data, payload) {
    const submission = find(data, 'submissions', payload.submission_id, 'Submission');
    if (submission.kind !== 'format' || submission.status !== 'in_review') fail('invalid_transition', 'Submission ' + submission.id + ' is not in format review.');
    if (payload.result === 'changes_required' && !payload.changes.length) fail('invalid_input', 'A review that requires changes lists them.');
    submission.status = payload.result;
    submission.review = {result: payload.result, changes: [...payload.changes], at: ctx.virtual_now};
    touch(ctx, submission, payload.result);
    if (payload.feedback) {   // the reviewer's file; its bytes come with the event's bundle
      if (!data.application) fail('invalid_input', 'A feedback file needs an application to belong to.');
      const f = payload.feedback, now = ctx.virtual_now, id = nextId(data, 'document');
      data.documents.push({id, title: f.filename, kind: 'feedback', created_at: now, updated_at: now, history: [{at: now, action: 'created', note: 'Version 1'}],
        versions: [{id: id + '.v1', number: 1, asset_id: f.asset_id, filename: f.filename, mime_type: f.mime_type, bytes: f.bytes, sha256: f.sha256, at: now, available: true}]});
      data.application.attachments.push({document_id: id, type: 'feedback', at: now, removed_at: null, submission_id: submission.id});
      data.application.updated_at = now;
    }
    const label = 'version ' + submission.version_number + ' of ' + find(data, 'documents', submission.document_id, 'Document').title;
    notices.record(ctx, data, 'format_reviewed', submission.id, payload.result === 'approved' ? 'Format review approved' : 'Format review: changes required',
      payload.result === 'approved'
        ? 'The format reviewer approved ' + label + '. The approval covers this version only.'
        : 'The format reviewer asked for changes to ' + label + ': ' + payload.changes.map(x => x.replace(/\.$/, '')).join('; ') + '. Submit a new version with the changes.');
  },

  'regalia.defense.result_recorded'(ctx, data, payload) {
    const now = ctx.virtual_now;
    const defense = find(data, 'defenses', payload.defense_id, 'Defense request');
    if (defense.status !== 'requested') fail('invalid_transition', 'Defense request ' + defense.id + ' is ' + defense.status + '; a result is recorded only for a requested defense.');
    if (ms(now) < views.startOf(data, defense)) fail('too_early', 'The defense starts at ' + views.fmt(data, views.startOf(data, defense)) + '; its result cannot be recorded before then.');
    defense.status = 'held';
    defense.result = payload.result;
    defense.result_at = now;
    for (const delay of data.delays) {
      if (delay.defense_id === defense.id && ['requested', 'approved'].includes(delay.status)) {
        delay.status = 'voided';
        touch(ctx, delay, 'voided', 'The defense result was recorded.');
      }
    }
    touch(ctx, defense, 'result_recorded', RESULT_LABEL[payload.result]);
  },

  'regalia.term.updated'(ctx, data, payload) {
    const now = ctx.virtual_now;
    if (payload.deposit_deadline === undefined && payload.closure_days === undefined) fail('invalid_input', 'Give a deposit deadline, closure days or both.');
    if (payload.deposit_deadline !== undefined) {
      if (ms(payload.deposit_deadline) <= ms(now)) fail('invalid_input', 'The deposit deadline must be in the future.');
      data.term.deposit_deadline = time.format(views.zoneOf(data), ms(payload.deposit_deadline));
    }
    if (payload.closure_days !== undefined) {
      for (const day of payload.closure_days) if (!time.validDate(day)) fail('invalid_input', 'Closure days are calendar dates written YYYY-MM-DD.');
      data.term.closure_days = [...new Set(payload.closure_days)].sort();
    }
    data.term.updated_at = now;
    log(ctx, 'regalia.term_updated', {term: data.term.name});
  }
};

function applyEvent(ctx, data, event) {
  const handler = handlers[event.operation];
  // Core rejects undeclared operations before the App is called; this guards a direct call of the hook.
  if (!handler) fail('invalid_event', 'Unsupported operation.');
  handler(ctx, data, event.payload);
  log(ctx, 'regalia.event_prepared', {event_id: event.event_id, operation: event.operation});
  return data;
}

module.exports = {applyEvent, RESULT_LABEL};

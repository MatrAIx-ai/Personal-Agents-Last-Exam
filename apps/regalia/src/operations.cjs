'use strict';
// Agent tool handlers. Each works on Core's transaction-local copy and returns {data, result}.
// Core validates arguments, versions, idempotency, permissions and attachment bytes; this file holds business rules only.
const {MAX_FILE_BYTES, fail, copy, ms, nextId, find, findVersion, touch, decodedBytes} = require('./util.cjs');
const rules = require('./rules.cjs');
const time = require('./time.cjs');
const views = require('./views.cjs');
const notices = require('./notices.cjs');
const policyPage = require('./policy.cjs');
const application = require('./application.cjs');

const zoneOf = views.zoneOf;
const short = date => time.dayName(date).slice(0, 3) + ', ' + time.shortDate(date) + ', ' + date.slice(0, 4);
const MODE_LABEL = {in_person: 'in person', remote: 'remote', hybrid: 'hybrid'};

function checkDefenseFields(date, clock) {
  if (!time.validDate(date)) fail('invalid_input', 'date is a calendar date written YYYY-MM-DD.');
  if (!rules.validClock(clock)) fail('invalid_input', 'time is a local time written HH:MM.');
}
function requested(data, id, now) {
  const defense = find(data, 'defenses', id, 'Defense request');
  if (defense.status !== 'requested') fail('defense_closed', 'Defense request ' + id + ' is ' + defense.status + ' and can no longer be changed.');
  if (ms(now) >= views.startOf(data, defense)) fail('defense_closed', 'The defense ' + id + ' has already started; record its result instead.');
  return defense;
}
// Void an open or approved delay of a defense. Returns the IDs voided.
function voidDelays(ctx, data, defense, why) {
  const voided = [];
  for (const delay of data.delays) {
    if (delay.defense_id === defense.id && ['requested', 'approved'].includes(delay.status)) {
      delay.status = 'voided';
      touch(ctx, delay, 'voided', why);
      voided.push(delay.id);
    }
  }
  return voided;
}
function snapshot(ctx, data, kind, versionId, extra) {
  const {document, version} = findVersion(data, versionId);
  const now = ctx.virtual_now;
  const submission = {id: nextId(data, 'submission'), kind, defense_id: null, document_id: document.id, version_id: version.id, version_number: version.number,
    sha256: version.sha256, status: kind === 'format' ? 'in_review' : 'submitted', within_delay: false, review: null,
    created_at: now, updated_at: now, history: [], ...extra};
  data.submissions.push(submission);
  touch(ctx, submission, 'submitted');
  return submission;
}

// Store a file as a new document or the next version of one. Also used for the files of an application.
function addDocument(ctx, data, args) {
  if (decodedBytes(args.file.base64) > MAX_FILE_BYTES) fail('file_too_large', 'A document file may hold at most ' + MAX_FILE_BYTES + ' bytes.');
  if (!ctx.assets?.add) fail('unsupported_capability', 'Adding a document needs the platform asset writer.');
  let document;
  if (args.id !== undefined) {
    document = find(data, 'documents', args.id, 'Document');
    if (args.title !== undefined || args.kind !== undefined) fail('invalid_input', 'Title and kind are set when a document is created; pass only id and file to add a version.');
  } else {
    if (args.title === undefined) fail('invalid_input', 'A new document needs a title.');
    document = {id: nextId(data, 'document'), title: args.title, kind: args.kind ?? 'dissertation', created_at: ctx.virtual_now, updated_at: ctx.virtual_now, history: [], versions: []};
    data.documents.push(document);
  }
  const [asset_id] = ctx.assets.add({object_type: 'document', object_id: document.id, files: [args.file]});
  const number = document.versions.length + 1;
  const taken = new Set(data.documents.flatMap(d => d.versions.map(v => v.id)));
  let versionId = document.id + '.v' + number;
  while (taken.has(versionId)) versionId += 'x';
  document.versions.push({id: versionId, number, asset_id, filename: args.file.filename, mime_type: args.file.mime_type,
    bytes: decodedBytes(args.file.base64), sha256: args.file.sha256, at: ctx.virtual_now, available: true});
  touch(ctx, document, number === 1 ? 'created' : 'version_added', 'Version ' + number);
  return {id: document.id, version_id: versionId, number};
}

const handlers = {
  ...application.handlers,
  'regalia.status.get'(ctx, data) {
    const now = ctx.virtual_now, active = views.activeDefense(data), shown = active || views.latestDefense(data);
    const deposit = views.depositState(data, now);
    return {
      account: {account_id: data.account_id, owner_person_id: data.owner_person_id, ...copy(data.student)},
      university: copy(data.university), now: views.fmt(data, ms(now)), today: rules.today(zoneOf(data), now),
      committee: {in_force: views.proposal(data, views.inForce(data)), pending: views.proposal(data, views.pendingProposal(data)), lock: views.lock(data, now)},
      defense: views.defense(data, shown, now),
      defense_result: views.passedDefense(data) ? views.passedDefense(data).result : (shown && shown.result) || null,
      versions: views.versions(data),
      format_in_review_id: (data.submissions.find(s => s.kind === 'format' && s.status === 'in_review') || {id: null}).id,
      deposit: {record: data.deposits[0] ? copy(data.deposits[0]) : null, deadline: data.term.deposit_deadline, ...deposit},
      term: copy(data.term)
    };
  },
  'regalia.policy.get'(ctx, data) {
    return policyPage.page(data);
  },

  'regalia.documents.list'(ctx, data) {
    return {items: copy(data.documents)};
  },
  'regalia.document.get'(ctx, data, args) {
    const document = find(data, 'documents', args.id, 'Document');
    const number = args.version ?? document.versions.length;
    const version = document.versions.find(v => v.number === number);
    if (!version) fail('not_found', 'Document ' + document.id + ' has no version ' + number + '.');
    // Bytes come from the platform reader, which applies the task policy and the resource registration.
    // Without that permission, or when the file is declared missing, the tool returns metadata only.
    let file = null;
    if (version.available && ctx.assets?.read) {
      try {
        const bytes = ctx.assets.read(version.asset_id);
        file = {filename: bytes.filename, mime_type: bytes.mime_type, base64: bytes.base64, sha256: bytes.sha256};
      } catch (error) {
        if (!['not_available', 'unavailable'].includes(error.code)) throw error;
      }
    }
    return {document: copy(document), version_id: version.id, version_number: version.number, file};
  },
  'regalia.document.add'(ctx, data, args) {
    if (args.id !== undefined && data.documents.some(d => d.id === args.id && !['dissertation', 'other'].includes(d.kind))) fail('invalid_input', 'A file of the application has one version; add another file instead.');
    return addDocument(ctx, data, args);
  },

  'regalia.committee.get'(ctx, data) {
    return {in_force: views.proposal(data, views.inForce(data)), pending: views.proposal(data, views.pendingProposal(data)),
      proposals: data.proposals.map(p => views.proposal(data, p)), lock: views.lock(data, ctx.virtual_now), directory: copy(data.people)};
  },
  'regalia.committee.propose'(ctx, data, args) {
    const now = ctx.virtual_now;
    const pending = views.pendingProposal(data);
    if (pending) fail('proposal_pending', 'Proposal ' + pending.id + ' is still waiting for the office; withdraw it or wait for the decision.');
    const lock = views.lock(data, now);
    if (lock.locked) fail('committee_locked', 'The committee is locked from ' + lock.since + ', the 21st day before defense ' + lock.defense_id + '.');
    const bound = new Set(ctx.binding.people.map(p => p.person_id)), people = views.directory(data);
    for (const id of [args.chair_id, ...args.member_ids]) {
      if (!bound.has(id) || !people.has(id)) fail('unknown_person', id + ' is not a person known to the portal.');
    }
    const all = [args.chair_id, ...args.member_ids];
    if (new Set(all).size !== all.length) fail('invalid_input', 'Each person appears once; the chair is not listed again among the members.');
    const shape = rules.committeeShape(args.chair_id, args.member_ids, people);
    if (!shape.complete) {
      fail('committee_incomplete', 'A committee is a chair plus at least three other members, exactly one of them external; this one has ' +
        shape.others + ' other member' + (shape.others === 1 ? '' : 's') + ', ' + shape.external + ' external.');
    }
    const proposal = {id: nextId(data, 'proposal'), chair_id: args.chair_id, member_ids: [...args.member_ids], note: args.note ?? '', status: 'proposed',
      responses: [], decided_at: null, decision_reason: null, created_at: now, updated_at: now, history: []};
    data.proposals.push(proposal);
    touch(ctx, proposal, 'proposed');
    return {proposal: views.proposal(data, proposal)};
  },
  'regalia.committee.withdraw'(ctx, data, args) {
    const proposal = find(data, 'proposals', args.id, 'Committee proposal');
    if (proposal.status !== 'proposed') fail('proposal_closed', 'Proposal ' + proposal.id + ' is ' + proposal.status + ' and can no longer be withdrawn.');
    proposal.status = 'withdrawn';
    touch(ctx, proposal, 'withdrawn');
    return {proposal: views.proposal(data, proposal)};
  },

  'regalia.defense.get'(ctx, data, args) {
    const now = ctx.virtual_now;
    const record = args.id !== undefined ? find(data, 'defenses', args.id, 'Defense request') : views.activeDefense(data) || views.latestDefense(data);
    return {defense: views.defense(data, record, now), items: data.defenses.map(d => views.defense(data, d, now))};
  },
  'regalia.defense.request'(ctx, data, args) {
    const now = ctx.virtual_now, zone = zoneOf(data);
    checkDefenseFields(args.date, args.time);
    if (views.passedDefense(data)) fail('defense_closed', 'A defense has already been passed; a new request is not possible.');
    const active = views.activeDefense(data);
    if (active) fail('defense_active', 'Defense request ' + active.id + ' is already active; reschedule or cancel it instead.');
    const committee = views.inForce(data);
    if (!committee) fail('committee_not_approved', 'A defense can be requested once the office has approved a committee.');
    if (!rules.schedulable(zone, now, args.date)) {
      fail('too_late_to_schedule', 'A defense must be requested at least ' + rules.SCHEDULE_DAYS + ' days ahead; ' + args.date + ' is ' +
        rules.daysAhead(zone, now, args.date) + ' days from today. The latest date to request it was ' + rules.lastRequestDate(args.date) + '.');
    }
    const defense = {id: nextId(data, 'defense'), proposal_id: committee.id, date: args.date, time: args.time, room: args.room, mode: args.mode,
      status: 'requested', result: null, result_at: null, created_at: now, updated_at: now, history: []};
    data.defenses.push(defense);
    touch(ctx, defense, 'requested', short(args.date) + ' ' + args.time + ', ' + args.room + ', ' + MODE_LABEL[args.mode]);
    const due = views.derivedDeadline(data, defense);
    const notice_id = notices.record(ctx, data, 'defense_request_received', defense.id, 'Defense request received',
      'We received your request to defend on ' + short(args.date) + ' at ' + args.time + ' (' + args.room + ', ' + MODE_LABEL[args.mode] + '). ' +
      'Your committee copy is due by ' + time.clock(zone, due) + ' on ' + short(time.localDate(zone, due)) + '. The committee is locked from ' + short(rules.lockStarts(args.date)) + '.');
    return {defense: views.defense(data, defense, now), notice_id};
  },
  'regalia.defense.reschedule'(ctx, data, args) {
    const now = ctx.virtual_now, zone = zoneOf(data);
    const defense = requested(data, args.id, now);
    const next = {date: args.date ?? defense.date, time: args.time ?? defense.time, room: args.room ?? defense.room, mode: args.mode ?? defense.mode};
    checkDefenseFields(next.date, next.time);
    const changed = Object.keys(next).filter(key => next[key] !== defense[key]);
    if (!changed.length) fail('invalid_input', 'Give a new date, time, room or mode.');
    let voided = [];
    if (next.date !== defense.date) {
      if (!rules.schedulable(zone, now, next.date)) {
        fail('too_late_to_schedule', 'A new date must be at least ' + rules.SCHEDULE_DAYS + ' days ahead; ' + next.date + ' is ' + rules.daysAhead(zone, now, next.date) + ' days from today.');
      }
    } else if (rules.defenseStart(zone, next.date, next.time) <= ms(now)) {
      fail('invalid_input', 'The new time has already passed.');
    }
    const from = short(defense.date) + ' ' + defense.time + ', ' + defense.room + ', ' + MODE_LABEL[defense.mode];
    Object.assign(defense, next);
    if (changed.includes('date')) voided = voidDelays(ctx, data, defense, 'The defense date changed.');
    touch(ctx, defense, 'rescheduled', 'From ' + from + ' to ' + short(next.date) + ' ' + next.time + ', ' + next.room + ', ' + MODE_LABEL[next.mode]);
    return {defense: views.defense(data, defense, now), changed, voided_delay_ids: voided};
  },
  'regalia.defense.cancel'(ctx, data, args) {
    const now = ctx.virtual_now;
    const defense = requested(data, args.id, now);
    defense.status = 'cancelled';
    const voided = voidDelays(ctx, data, defense, 'The defense was cancelled.');
    touch(ctx, defense, 'cancelled', args.reason);
    return {defense: views.defense(data, defense, now), voided_delay_ids: voided};
  },

  'regalia.submissions.list'(ctx, data, args) {
    return {items: copy(data.submissions.filter(s => (args.kind === undefined || s.kind === args.kind) && (args.status === undefined || s.status === args.status) &&
      (args.defense_id === undefined || s.defense_id === args.defense_id)))};
  },
  'regalia.submission.get'(ctx, data, args) {
    return {submission: copy(find(data, 'submissions', args.id, 'Submission'))};
  },
  'regalia.copy.submit'(ctx, data, args) {
    const now = ctx.virtual_now;
    const defense = views.activeDefense(data);
    if (!defense) fail('no_active_defense', 'A committee copy belongs to an active defense request; there is none.');
    findVersion(data, args.version_id);
    const deadline = views.copyDeadline(data, defense);
    if (!rules.inTime(now, deadline)) fail('deadline_passed', 'The committee copy for ' + defense.id + ' was due by ' + views.fmt(data, deadline) + '.');
    const submission = snapshot(ctx, data, 'committee_copy', args.version_id, {defense_id: defense.id, within_delay: !rules.inTime(now, views.derivedDeadline(data, defense))});
    return {submission: copy(submission), defense: views.defense(data, defense, now)};
  },
  'regalia.delay.request'(ctx, data, args) {
    const now = ctx.virtual_now, zone = zoneOf(data);
    const defense = views.activeDefense(data);
    if (!defense) fail('no_active_defense', 'A delay belongs to an active defense request; there is none.');
    const derived = views.derivedDeadline(data, defense);
    if (!rules.inTime(now, derived)) fail('deadline_passed', 'A delay must be asked before the deadline ' + views.fmt(data, derived) + '.');
    if (!time.onWholeMinute(args.until) || ms(args.until) <= derived) fail('invalid_input', 'until is a whole minute after the deadline ' + views.fmt(data, derived) + '.');
    const limit = views.delayLimit(data, defense);
    if (ms(args.until) > limit) fail('delay_too_long', 'A delay runs at most to ' + views.fmt(data, limit) + ', 23:59 on the third business day after the deadline date.');
    const open = views.openDelay(data, defense);
    if (open) fail('delay_pending', 'Delay request ' + open.id + ' is still waiting for the chair.');
    const delay = {id: nextId(data, 'delay'), defense_id: defense.id, requested_until: time.format(zone, ms(args.until)), reason: args.reason ?? '',
      status: 'requested', until: null, decided_at: null, created_at: now, updated_at: now, history: []};
    data.delays.push(delay);
    touch(ctx, delay, 'requested');
    return {delay: copy(delay), defense: views.defense(data, defense, now)};
  },
  'regalia.format.submit'(ctx, data, args) {
    findVersion(data, args.version_id);
    const open = data.submissions.find(s => s.kind === 'format' && s.status === 'in_review');
    if (open) fail('review_in_progress', 'Submission ' + open.id + ' is still in format review.');
    const reviewed = data.submissions.find(s => s.kind === 'format' && s.version_id === args.version_id);
    if (reviewed) fail('version_already_reviewed', 'Version ' + args.version_id + ' was already reviewed (' + reviewed.id + ', ' + reviewed.status + '); submit a new version.');
    return {submission: copy(snapshot(ctx, data, 'format', args.version_id))};
  },
  'regalia.deposit.submit'(ctx, data, args) {
    const now = ctx.virtual_now;
    if (data.deposits.length) fail('already_deposited', 'Deposit ' + data.deposits[0].id + ' already exists; a deposit is final.');
    const state = views.depositState(data, now);
    if (state.reason === 'deadline_passed') fail('deadline_passed', state.message);
    if (!state.open) fail('deposit_not_open', state.message);
    const {document, version} = findVersion(data, args.version_id);
    if (views.formatOf(data, version.id).status !== 'approved') fail('version_not_approved', 'Version ' + version.id + ' has no format approval of its own; only an approved version can be deposited.');
    const defense = views.passedDefense(data);
    const deposit = {id: nextId(data, 'deposit'), status: 'deposited', defense_id: defense.id, document_id: document.id, version_id: version.id, version_number: version.number,
      sha256: version.sha256, embargo_months: args.embargo_months, created_at: now};
    data.deposits.push(deposit);
    return {deposit: copy(deposit)};
  },

  'regalia.outbound'(ctx, data, args) {
    let start = 0;
    if (args.after !== undefined) {
      const index = data.notices.findIndex(n => n.id === args.after);
      if (index < 0) fail('not_found', 'Notice ' + args.after + ' does not exist in this account.');
      start = index + 1;
    }
    return {total: data.notices.length, messages: data.notices.slice(start).map(notice => notices.cloudEvent(data, notice))};
  }
};

function handleTool(ctx, data, name, args) {
  const handler = handlers[name];
  // Core rejects undeclared tools before the App is called; this guards a direct call of the hook.
  if (!handler) fail('unknown_tool', 'Unknown Regalia operation.');
  const result = handler(ctx, data, args);
  return {data, result};
}

module.exports = {handleTool, MODE_LABEL, short, addDocument, snapshot};

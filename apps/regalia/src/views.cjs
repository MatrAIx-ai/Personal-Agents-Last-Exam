'use strict';
// Read views. Everything here is computed from the stored records and the run clock; nothing is stored.
const {copy, ms} = require('./util.cjs');
const rules = require('./rules.cjs');
const time = require('./time.cjs');

const zoneOf = data => data.university.time_zone;
const fmt = (data, epochMs) => time.format(zoneOf(data), epochMs);
const directory = data => new Map(data.people.map(p => [p.person_id, p]));

const inForce = data => data.proposals.find(p => p.status === 'approved') || null;
const pendingProposal = data => data.proposals.find(p => p.status === 'proposed') || null;
const activeDefense = data => data.defenses.find(d => d.status === 'requested') || null;
const passedDefense = data => data.defenses.find(d => d.status === 'held' && rules.PASSES.includes(d.result)) || null;
const latestDefense = data => data.defenses.length ? data.defenses[data.defenses.length - 1] : null;

// The committee is locked from the 21st day before an active defense request.
function lock(data, now) {
  const defense = activeDefense(data);
  if (!defense) return {locked: false, since: null, defense_id: null};
  const since = rules.lockStarts(defense.date);
  return {locked: rules.today(zoneOf(data), now) >= since, since, defense_id: defense.id};
}

const startOf = (data, defense) => rules.defenseStart(zoneOf(data), defense.date, defense.time);
const derivedDeadline = (data, defense) => rules.copyDeadline(zoneOf(data), defense.date);
// The latest approval of a delay for this defense sets the deadline; otherwise the derived one applies.
function approvedDelay(data, defense) {
  const approved = data.delays.filter(d => d.defense_id === defense.id && d.status === 'approved');
  approved.sort((a, b) => ms(a.decided_at) - ms(b.decided_at));
  return approved.length ? approved[approved.length - 1] : null;
}
function copyDeadline(data, defense) {
  const delay = approvedDelay(data, defense);
  return delay ? ms(delay.until) : derivedDeadline(data, defense);
}
const delayLimit = (data, defense) => rules.delayLimit(zoneOf(data), rules.copyDeadlineDate(defense.date), data.term.closure_days);
const openDelay = (data, defense) => data.delays.find(d => d.defense_id === defense.id && d.status === 'requested') || null;
const copiesOf = (data, defense) => data.submissions.filter(s => s.kind === 'committee_copy' && s.defense_id === defense.id);

function defense(data, record, now) {
  if (!record) return null;
  const zone = zoneOf(data), active = record.status === 'requested', delay = approvedDelay(data, record);
  const copies = copiesOf(data, record), current = copies.length ? copies[copies.length - 1] : null;
  const deadline = copyDeadline(data, record);
  return {
    ...copy(record),
    start: fmt(data, startOf(data, record)),
    last_request_date: rules.lastRequestDate(record.date),
    committee_lock_starts: rules.lockStarts(record.date),
    copy_deadline_derived: fmt(data, derivedDeadline(data, record)),
    copy_deadline: fmt(data, deadline),
    delay_limit: fmt(data, delayLimit(data, record)),
    approved_delay_id: delay ? delay.id : null,
    open_delay_id: active && openDelay(data, record) ? openDelay(data, record).id : null,
    copy_open: active && rules.inTime(now, deadline),
    delay_request_open: active && !openDelay(data, record) && rules.inTime(now, derivedDeadline(data, record)),
    current_copy_id: current ? current.id : null,
    copy_ids: copies.map(s => s.id),
    delays: copy(data.delays.filter(d => d.defense_id === record.id)),
    local_today: rules.today(zone, now)
  };
}

// Format status of one version: approved, changes_required, in_review or not_submitted.
function formatOf(data, versionId) {
  const subs = data.submissions.filter(s => s.kind === 'format' && s.version_id === versionId);
  const last = subs.length ? subs[subs.length - 1] : null;
  return {
    status: last ? last.status : 'not_submitted',
    submission_id: last ? last.id : null,
    reviewed_at: last && last.review ? last.review.at : null,
    changes: last && last.review ? copy(last.review.changes) : []
  };
}
function versions(data) {
  return data.documents.flatMap(document => document.versions.map(v => {
    const f = formatOf(data, v.id);
    return {document_id: document.id, document_title: document.title, document_kind: document.kind, version_id: v.id, number: v.number,
      filename: v.filename, mime_type: v.mime_type, bytes: v.bytes, sha256: v.sha256, added_at: v.at,
      format_status: f.status, format_submission_id: f.submission_id, format_reviewed_at: f.reviewed_at, format_changes: f.changes};
  }));
}

// Whether a deposit can be submitted now, and if not, why (the first reason that applies).
function depositState(data, now) {
  const deposit = data.deposits[0] || null;
  if (deposit) return {open: false, reason: 'already_deposited', message: 'The dissertation was deposited on ' + time.shortDate(time.localDate(zoneOf(data), deposit.created_at)) + '; a deposit is final.'};
  if (!passedDefense(data)) return {open: false, reason: 'no_pass', message: 'The deposit opens once a defense result of passed or passed with revisions is recorded.'};
  if (!rules.inTime(now, data.term.deposit_deadline)) return {open: false, reason: 'deadline_passed', message: 'The deposit deadline for ' + data.term.name + ' has passed.'};
  return {open: true, reason: null, message: 'The deposit is open until ' + time.localTime(zoneOf(data), data.term.deposit_deadline) + '.'};
}

function proposal(data, record) {
  if (!record) return null;
  const people = directory(data), name = id => (people.get(id) || {name: id}).name;
  const latest = new Map();
  for (const r of record.responses) latest.set(r.member_id, r.response);
  return {...copy(record), chair_name: name(record.chair_id),
    members: record.member_ids.map(id => ({person_id: id, name: name(id), external: Boolean(people.get(id)?.external), response: latest.get(id) || 'none'}))};
}

module.exports = {zoneOf, fmt, directory, inForce, pendingProposal, activeDefense, passedDefense, latestDefense, lock, startOf, derivedDeadline,
  approvedDelay, copyDeadline, delayLimit, openDelay, copiesOf, defense, formatOf, versions, depositState, proposal};

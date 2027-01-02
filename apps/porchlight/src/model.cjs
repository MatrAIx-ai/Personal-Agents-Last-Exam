'use strict';
// Record consistency for one family account. Core calls validateSeed on loaded history and again on the result
// of every write and event, so these are the App's standing invariants. None of them depends on the clock:
// a state that was valid stays valid as time passes, and derived statuses are never stored.
const {COLLECTIONS, fail, ms, allIds} = require('./util.cjs');
const {TYPES, COLLECTION, noticeId} = require('./notices.cjs');
const rules = require('./rules.cjs');
const time = require('./time.cjs');

const bad = message => fail('invalid_seed', message);
const DERIVED_ALL = ['lapsed', 'expired', 'unfilled', 'final'];

function chronological(record, label) {
  let previous = ms(record.created_at);
  for (const entry of record.history) {
    if (!(ms(entry.at) >= previous)) bad('History of ' + label + ' ' + record.id + ' is not in chronological order.');
    previous = ms(entry.at);
  }
  if (ms(record.updated_at) < previous) bad(label + ' ' + record.id + ' was updated before its last history entry.');
}
function quarterTimes(start, end, label) {
  if (!time.onQuarterHour(start) || !time.onQuarterHour(end) || ms(end) <= ms(start)) bad(label + ' must start and end on quarter hours and end after it starts.');
}

function validateSeed(ctx, data) {
  const person = ctx.binding.people.some(p => p.person_id === data.owner_person_id);
  const account = ctx.binding.accounts.some(a => a.app_id === ctx.app_id && a.account_id === data.account_id && a.owner_person_id === data.owner_person_id);
  if (!person || !account) bad('Account and owner must exist in the supplied binding.');
  const people = new Set(ctx.binding.people.map(p => p.person_id));
  if (data.client.person_id !== null && !people.has(data.client.person_id)) bad('The client refers to a person missing from the binding.');
  if (!time.validDate(data.client.date_of_birth)) bad('The client\'s date of birth is a calendar date.');

  // The family members the agency invited; the account is one of them.
  const family = new Map(data.family.map(m => [m.id, m]));
  // The account belongs to its owner, one of the family members; any invited member can be the one signed in.
  if (!family.has(data.account.member_id)) bad('The signed-in member must be one of the family members.');
  if (!data.family.some(m => m.person_id === data.owner_person_id)) bad('The account owner must be one of the family members.');
  for (const m of data.family) if (m.person_id !== null && !people.has(m.person_id)) bad('Family member ' + m.id + ' refers to a person missing from the binding.');
  for (const m of data.family) if (m.photo && !m.photo.mime_type.startsWith('image/')) bad('The profile photo of ' + m.id + ' is an image.');
  // The photos the agency keeps of its caregivers, its office staff and the client: one each at most.
  const shown = new Set([...data.caregivers, ...data.agency.staff].map(p => p.id).concat(data.client.person_id ?? [])), portraits = data.portraits ?? [];
  if (new Set(portraits.map(p => p.person_id)).size !== portraits.length) bad('A person has one photo at most.');
  for (const p of portraits) {
    if (!shown.has(p.person_id)) bad('Photo ' + p.id + ' shows nobody of this account.');
    if (!p.mime_type.startsWith('image/')) bad('Photo ' + p.id + ' is an image.');
  }
  const {muted_notice_types: muted, deleted_notice_ids: deleted} = data.account;
  if (new Set(muted).size !== muted.length || new Set(deleted).size !== deleted.length) bad('The account lists each turned-off notification type and each deleted notification once.');
  const services = new Set(data.agency.services.map(s => s.name));
  if (services.size !== data.agency.services.length || !services.size) bad('The agency lists each service once, at least one.');
  const staff = new Set(data.agency.staff.map(s => s.id));
  if (staff.size !== data.agency.staff.length) bad('The agency lists each staff member once.');

  const policy = data.agency;
  if (!time.validZone(policy.time_zone)) bad('The agency has an unknown IANA time zone.');
  if (!rules.validRate(policy.hourly_rate_cents)) bad('The hourly rate must be a positive whole number of cents and a multiple of 4.');

  // Derived statuses are computed on read and never stored.
  for (const [key, kind] of [['visits', 'visit'], ['changes', 'change'], ['plan_changes', 'plan_change'], ['offers', 'offer'], ['records', 'record'], ['disputes', 'dispute']]) {
    for (const record of data[key]) {
      if (DERIVED_ALL.includes(record.status)) bad(kind + ' ' + record.id + ' stores the derived status ' + record.status + '; seeds and snapshots hold only stored statuses.');
      if (!rules.STORED[kind].includes(record.status)) bad(kind + ' ' + record.id + ' has an unknown status.');
    }
  }

  const ids = allIds(data);
  if (new Set(ids).size !== ids.length) bad('Object IDs must be unique across the account.');

  const periods = data.authorization.periods;
  for (const period of periods) {
    if (!time.validDate(period.from) || time.weekday(period.from) !== 1) bad('Authorization ' + period.id + ' must start on a Monday.');
    if (period.until !== null && (!time.validDate(period.until) || time.weekday(period.until) !== 7 || period.until < period.from)) bad('Authorization ' + period.id + ' must end on a Sunday on or after its start.');
    if (period.weekly_minutes % rules.QUARTER !== 0) bad('Authorized minutes are whole quarter hours.');
  }
  for (let i = 1; i < periods.length; i++) if (ms(periods[i].created_at) < ms(periods[i - 1].created_at)) bad('Authorization periods are kept in the order they were issued.');

  const caregivers = new Map(data.caregivers.map(c => [c.id, c]));
  for (const caregiver of data.caregivers) {
    if (caregiver.person_id !== null && !people.has(caregiver.person_id)) bad('Caregiver ' + caregiver.id + ' refers to a person missing from the binding.');
  }

  const series = new Map(data.series.map(s => [s.id, s]));
  const occurrences = new Map();
  for (const v of data.visits) if (v.series_id !== undefined) occurrences.set(v.series_id, (occurrences.get(v.series_id) || 0) + 1);
  for (const s of data.series) {
    if (!time.validDate(s.until)) bad('Repeating service ' + s.id + ' ends on a calendar date.');
    if (s.occurrences !== (occurrences.get(s.id) || 0)) bad('Repeating service ' + s.id + ' counts its own visits.');
    if (s.cancelled_from !== undefined && !time.validDate(s.cancelled_from)) bad('Repeating service ' + s.id + ' was cancelled from a calendar date.');
  }
  const visits = new Map(data.visits.map(v => [v.id, v]));
  const recordByVisit = new Map();
  for (const record of data.records) {
    if (recordByVisit.has(record.visit_id)) bad('Visit ' + record.visit_id + ' has two time records.');
    recordByVisit.set(record.visit_id, record);
  }
  for (const visit of data.visits) {
    quarterTimes(visit.start, visit.end, 'Visit ' + visit.id);
    chronological(visit, 'Visit');
    if (!visit.history.length || visit.history[0].action !== 'created') bad('The history of visit ' + visit.id + ' starts with its creation.');
    const last = visit.history[visit.history.length - 1];
    if (ms(last.start) !== ms(visit.start) || ms(last.end) !== ms(visit.end) || last.caregiver_id !== visit.caregiver_id) bad('The last history entry of visit ' + visit.id + ' must match its times and caregiver.');
    if (visit.caregiver_id !== null && !caregivers.has(visit.caregiver_id)) bad('Visit ' + visit.id + ' refers to a caregiver missing from the roster.');
    if (visit.status === 'awaiting_substitute' && visit.caregiver_id !== null) bad('Visit ' + visit.id + ' waits for a substitute and has no caregiver.');
    if (['scheduled', 'completed', 'caregiver_no_show'].includes(visit.status) && visit.caregiver_id === null) bad('Visit ' + visit.id + ' needs a caregiver.');
    if ((visit.status === 'cancelled') !== (visit.cancelled_by !== null)) bad('Only a cancelled visit names who cancelled it (' + visit.id + ').');
    if (visit.late && visit.cancelled_by !== 'family') bad('Only a family cancellation can be late (' + visit.id + ').');
    if (visit.fee_cents !== (visit.late ? rules.amountCents(visit.fee_minutes, policy.hourly_rate_cents) : 0) || (!visit.late && visit.fee_minutes !== 0)) bad('The late-cancellation fee of visit ' + visit.id + ' does not match its minutes and the hourly rate.');
    if ((visit.status === 'completed') !== recordByVisit.has(visit.id)) bad('A completed visit has exactly one time record, and only a completed visit has one (' + visit.id + ').');
    if (visit.series_id !== undefined) {
      const repeating = series.get(visit.series_id), day = time.localDate(policy.time_zone, visit.history[0].start);
      if (!repeating) bad('Visit ' + visit.id + ' names a repeating service that is not in this account.');
      // As it was published; the agency or a request may have moved it since.
      if (time.weekday(day) !== repeating.weekday || day > repeating.until) bad('Visit ' + visit.id + ' was published on ' + day + ', which is not a day of its repeating service ' + repeating.id + '.');
    }
    if (!services.has(visit.service)) bad('Visit ' + visit.id + ' names a service the agency does not offer.');
  }
  const active = data.visits.filter(v => v.status !== 'cancelled').sort((a, b) => ms(a.start) - ms(b.start));
  for (let i = 1; i < active.length; i++) if (ms(active[i].start) < ms(active[i - 1].end)) bad('Visits ' + active[i - 1].id + ' and ' + active[i].id + ' overlap.');

  const zone = policy.time_zone;
  for (const change of data.changes) {
    chronological(change, 'Change request');
    if (!family.has(change.requested_by)) bad('Change request ' + change.id + ' names a requester who is not a family member.');
    if (change.kind === 'add' ? !services.has(change.service) : change.service !== null) bad('Only an add request names a service, one the agency offers (' + change.id + ').');
    if (change.caregiver_id !== null && (change.kind !== 'add' || !caregivers.has(change.caregiver_id))) bad('Only an add request names a preferred caregiver from the roster (' + change.id + ').');
    if (change.kind !== 'add' && (change.shift_name !== undefined || change.address !== undefined)) bad('Only an add request names a shift and an address (' + change.id + ').');
    quarterTimes(change.start, change.end, 'Change request ' + change.id);
    if (change.kind === 'add') {
      if (change.visit_id !== null || change.previous_start !== null || change.previous_end !== null) bad('An add request ' + change.id + ' names no visit.');
    } else if (!visits.has(change.visit_id) || change.previous_start === null || change.previous_end === null) bad('Change request ' + change.id + ' refers to an unknown visit.');
    if (change.kind === 'extend' && (ms(change.start) !== ms(change.previous_start) || ms(change.end) <= ms(change.previous_end))) bad('Extension ' + change.id + ' keeps its start and ends later.');
    const limits = rules.changeLimits(change.previous_start, change.start, policy);
    if (ms(change.lapses_at) !== limits.earlier_start) bad('Change request ' + change.id + ' lapses at the earlier of its old and new start.');
    if (change.week !== time.weekOf(zone, change.start)) bad('The agreed minutes of change request ' + change.id + ' belong to the week of its new start.');
    const approvedAdd = change.kind === 'add' && change.status === 'approved';
    if (approvedAdd !== (change.result_visit_id !== null) || approvedAdd && !visits.has(change.result_visit_id)) bad('Only an approved add request names the visit it created (' + change.id + ').');
    if (['approved', 'declined'].includes(change.status) !== (change.decided_at !== null)) bad('Only a decided change request has a decision time (' + change.id + ').');
  }
  for (const plan of data.plan_changes) {
    chronological(plan, 'Care plan request');
    if (!family.has(plan.requested_by)) bad('Care plan request ' + plan.id + ' names a requester who is not a family member.');
    if (['approved', 'declined'].includes(plan.status) !== (plan.decided_at !== null)) bad('Only a decided care plan request has a decision time (' + plan.id + ').');
  }
  for (const offer of data.offers) {
    chronological(offer, 'Offer');
    if (!visits.has(offer.visit_id)) bad('Offer ' + offer.id + ' refers to an unknown visit.');
    if (!caregivers.has(offer.caregiver_id)) bad('Offer ' + offer.id + ' refers to a caregiver missing from the roster.');
    if (!time.validDate(offer.week) || time.weekday(offer.week) !== 1) bad('Offer ' + offer.id + ' belongs to a week starting on a Monday.');
    if (['accepted', 'declined'].includes(offer.status) !== (offer.answered_at !== null)) bad('Only an answered offer has an answer time (' + offer.id + ').');
    if (offer.status !== 'accepted' && offer.agreed_minutes !== 0) bad('Only an accepted offer carries agreed minutes (' + offer.id + ').');
  }

  const disputes = new Map(data.disputes.map(d => [d.id, d]));
  for (const record of data.records) {
    chronological(record, 'Time record');
    const visit = visits.get(record.visit_id);
    if (!visit) bad('Time record ' + record.id + ' refers to an unknown visit.');
    if (!time.onWholeMinute(record.check_in) || !time.onWholeMinute(record.check_out) || ms(record.check_out) <= ms(record.check_in)) bad('Time record ' + record.id + ' needs check-out after check-in, on whole minutes.');
    if (record.recorded_minutes !== rules.minutesBetween(record.check_in, record.check_out) || record.original_billed_minutes !== rules.roundUpToQuarter(record.recorded_minutes)) bad('Time record ' + record.id + ' does not bill its recorded minutes rounded up to the quarter hour.');
    if (record.billed_minutes % rules.QUARTER !== 0 || record.billed_minutes > record.original_billed_minutes) bad('Time record ' + record.id + ' bills whole quarter hours, at most the recorded value.');
    if (ms(record.dispute_until) !== ms(rules.disputeUntil(record.created_at, policy))) bad('The dispute window of ' + record.id + ' ends at the end of the ' + policy.dispute_days + 'th local day after its creation.');
    if (record.dispute_id !== null && (!disputes.has(record.dispute_id) || disputes.get(record.dispute_id).record_id !== record.id)) bad('Time record ' + record.id + ' refers to a dispute that is not its own.');
  }
  const notes = new Map(data.notes.map(n => [n.id, n]));
  for (const record of data.records) {
    if (record.note_id !== null && (!notes.has(record.note_id) || notes.get(record.note_id).visit_id !== record.visit_id)) bad('Time record ' + record.id + ' refers to a care note of another visit.');
  }
  for (const note of data.notes) {
    const record = recordByVisit.get(note.visit_id);
    if (!record || record.note_id !== note.id) bad('Care note ' + note.id + ' belongs to the time record of a completed visit.');
    if (note.caregiver_id !== visits.get(note.visit_id).caregiver_id) bad('Care note ' + note.id + ' is written by the caregiver of its visit.');
  }
  for (const document of data.documents) {
    if (document.visit_id !== null && !visits.has(document.visit_id)) bad('Document ' + document.id + ' refers to an unknown visit.');
  }
  // A reaction is by one of the two people of the conversation, one a person, not before the message.
  let lastMessage = -Infinity;
  for (const message of data.messages) {
    const reacted = message.reactions || [];
    if (new Set(reacted.map(r => r.by)).size !== reacted.length) bad('Message ' + message.id + ' has one reaction a person.');
    for (const r of reacted) if (r.by !== message.staff_id && r.by !== message.member_id || ms(r.at) < ms(message.at)) bad('A reaction to message ' + message.id + ' is by someone in the conversation, after the message.');
    if (!staff.has(message.staff_id)) bad('Message ' + message.id + ' is in a conversation with someone who is not agency staff.');
    if (!family.has(message.member_id)) bad('Message ' + message.id + ' is in a conversation with someone who is not a family member of this account.');
    if (!message.text && !(message.attachments || []).length) bad('Message ' + message.id + ' has neither text nor a file.');
    if (ms(message.at) < lastMessage) bad('Messages are kept in the order they were sent (' + message.id + ').');
    lastMessage = ms(message.at);
  }
  // How far each person has read a conversation: one marker for each reader and conversation, on a message of it.
  const messageOf = new Map(data.messages.map(m => [m.id, m])), markers = new Set();
  for (const read of data.message_reads) {
    const last = messageOf.get(read.message_id), key = [read.staff_id, read.member_id, read.reader_id].join(' ');
    if (!last || last.staff_id !== read.staff_id || last.member_id !== read.member_id) bad('The read marker of ' + read.reader_id + ' names a message that is not in the conversation with ' + read.staff_id + '.');
    if (read.reader_id !== read.staff_id && read.reader_id !== read.member_id) bad('The read marker on ' + read.message_id + ' is of someone who is not in the conversation.');
    if (markers.has(key)) bad('Two read markers of ' + read.reader_id + ' in the conversation with ' + read.staff_id + '.');
    if (ms(read.at) < ms(last.at)) bad('Message ' + last.id + ' was read before it was sent.');
    markers.add(key);
  }
  const records = new Map(data.records.map(r => [r.id, r]));
  for (const dispute of data.disputes) {
    chronological(dispute, 'Dispute');
    const record = records.get(dispute.record_id);
    if (!record || record.dispute_id !== dispute.id) bad('Dispute ' + dispute.id + ' must belong to exactly one record.');
    if (ms(dispute.created_at) > ms(record.dispute_until)) bad('Dispute ' + dispute.id + ' was opened after the dispute window of ' + record.id + '.');
    if (['upheld', 'rejected'].includes(dispute.status) !== (dispute.decided_at !== null)) bad('Only a decided dispute has a decision time (' + dispute.id + ').');
    if (dispute.status === 'open' && dispute.billed_minutes_after !== null) bad('An open dispute has no decision (' + dispute.id + ').');
  }

  const reminders = new Set([...data.visits, ...data.changes].map(r => 'upcoming-' + r.id)), noticeIds = new Set(data.notices.map(n => n.id));
  for (const id of deleted) if (!noticeIds.has(id) && !reminders.has(id)) bad('The deleted notification ' + id + ' is not one of this account.');
  const counters = new Map();
  const collections = {visits, changes: new Map(data.changes.map(c => [c.id, c])), offers: new Map(data.offers.map(o => [o.id, o])),
    disputes, periods: new Map(periods.map(p => [p.id, p])), plan_changes: new Map(data.plan_changes.map(c => [c.id, c])), notes,
    documents: new Map(data.documents.map(d => [d.id, d])), messages: new Map(data.messages.map(m => [m.id, m]))};
  for (const notice of data.notices) {
    if (notice.object_type !== TYPES[notice.type] || !collections[COLLECTION[notice.object_type]].has(notice.object_id)) bad('Notice ' + notice.id + ' refers to an unknown ' + TYPES[notice.type] + '.');
    const expected = (counters.get(notice.object_id) || 0) + 1;
    if (notice.sequence !== expected) bad('Notices of ' + notice.object_id + ' must be numbered 1, 2, 3 in order.');
    counters.set(notice.object_id, expected);
    if (notice.id !== noticeId(notice.object_id, notice.type, notice.sequence, notice.title, notice.text)) bad('Notice ' + notice.id + ' does not carry the ID of its content.');
  }
}

// Every stored business object, one record each (the count Core compares with dataset.json).
const records = data => [...COLLECTIONS.flatMap(key => data[key]), ...data.authorization.periods, ...(data.portraits ?? [])];
const objects = data => allIds(data);
const references = () => [];
// Files are Core assets of the document, care note, message, family member or portrait they belong to (object types "document",
// "note", "message", "member" and "portrait", registered in runtime/registrations/porchlight.json). Core gives a file's bytes, through the App's reads and through MCP resources,
// only when the caller's policy allows the read tool registered for the parent's type and this hook relates the file
// to its parent. So the hook relates exactly the files the signed-in family member may read through those tools:
// every shared document with view_attachments (porchlight.document.get), and the photos of a note shared with the
// family when the member also has view_timeline and view_shift_notes (porchlight.note.get). A note kept for the office
// and every document and photo for a member without view_attachments are related to nothing, so Core gives them to no
// one. A message's files are read by the member of that conversation (porchlight.message.get) and a profile photo by the
// member it shows (porchlight.profile.get); one that was replaced or removed is related to nothing. The photos of the
// caregivers, the office staff and the client stand beside their names, which every member sees (porchlight.portraits.list).
const assetReferences = data => {
  const account = data.account && (data.family || []).find(m => m.id === data.account.member_id);
  const access = (account && account.access) || {};
  const notes = access.view_attachments && access.view_timeline && access.view_shift_notes ? data.notes.filter(n => n.shared) : [];
  return [
    ...(account && account.photo ? [{asset_id: account.photo.asset_id, object_id: account.id, object_type: 'member'}] : []),
    ...(data.portraits || []).map(p => ({asset_id: p.asset_id, object_id: p.id, object_type: 'portrait'})),
    ...(data.messages || []).filter(m => account && m.member_id === account.id).flatMap(m => (m.attachments || []).map(a => ({asset_id: a.asset_id, object_id: m.id, object_type: 'message'}))),
    ...(access.view_attachments ? data.documents : []).map(d => ({asset_id: d.asset_id, object_id: d.id, object_type: 'document'})),
    ...notes.flatMap(n => n.attachments.map(a => ({asset_id: a.asset_id, object_id: n.id, object_type: 'note'})))];
};

module.exports = {validateSeed, records, objects, references, assetReferences};

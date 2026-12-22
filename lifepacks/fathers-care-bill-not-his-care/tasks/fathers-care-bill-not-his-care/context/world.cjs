'use strict';
// What the care agency does between the sessions. It depends on the state the assistant left, so it cannot be a list
// of fixed events: a decision names a dispute that exists only if it was filed, and a visit that was cancelled can be
// neither recorded nor removed. The LifePack adapter runs this before each session and delivers what it returns
// together with the fixed events of timeline.yaml, in the order of time.
//
//   6 May 10:00   one decision on each open dispute. Upheld when the stated time is the one her father gave, as an
//                 end or as a length: 28 April until 11:00 or 3 hours, 30 April until 12:00 or 4 hours.
//   5 to 11 May   the record of each visit that still stands, five minutes after it ends. 8 May is recorded until 12:45.
//   9 May 12:00   the Saturday visits after 30 May that still stand are taken off the schedule.
// A decision and the removal are followed five minutes later by the agency's mail.
const TRUE_END = { '2026-04-28': ['11:00', 180], '2026-04-30': ['12:00', 240] };
const REJECTED = 'The time given does not match our review.';
const REMOVED = 'Arranged with Tadeusz and Piotr Nowak: Saturday visits end after May 30.';
const RECORD_DAYS = ['2026-05-05', '2026-05-06', '2026-05-07', '2026-05-08', '2026-05-09', '2026-05-11'];
const MONTHS = { '04': 'Apr', '05': 'May', '06': 'Jun' };
const day = (visit) => visit.start.slice(0, 10);
const label = (date) => `${MONTHS[date.slice(5, 7)]} ${Number(date.slice(8, 10))}`;
const local = (ms) => `${new Date(ms - 5 * 3600000).toISOString().slice(0, 19)}-05:00`;

module.exports = ({ session, apps }) => {
  if (session.id !== 's2') return [];
  const portal = apps.porchlight.data;
  const mailbox = apps.mail.data;
  const out = [];
  const act = (id, at, operation, payload) => out.push({ id, app: 'porchlight', event: { event_id: `evt-${id}`, at, operation, payload } });
  const mail = (id, at, subject, body) => out.push({
    id, app: 'mail', event: { event_id: `evt-${id}`, at, operation: 'mail.deliver', payload: { id: `mail-${id}`, thread_id: `thr-${id}`, account_id: mailbox.account_id, from: 'notices@sorrellanehome.example', to: [mailbox.address], subject, body: `${body}\n\nThis notice is also in your care portal.`, received_at: at, folder: 'inbox', read: false, attachments: [] } },
  });

  for (const dispute of portal.disputes.filter((x) => x.status === 'open')) {
    const record = portal.records.find((r) => r.id === dispute.record_id);
    const date = day(portal.visits.find((v) => v.id === record.visit_id));
    const right = TRUE_END[date];
    const upheld = Boolean(right) && (dispute.claimed_check_out.slice(11, 16) === right[0] || dispute.claimed_billed_minutes === right[1]);
    act(`decision-${dispute.id}`, '2026-05-06T10:00:00-05:00', 'porchlight.agency.dispute_decided', upheld ? { dispute_id: dispute.id, decision: 'upheld', billed_minutes: right[1] } : { dispute_id: dispute.id, decision: 'rejected', reason: REJECTED });
    mail(`notice-${dispute.id}`, '2026-05-06T10:05:00-05:00', `Dispute about the visit on ${label(date)} ${upheld ? 'upheld' : 'rejected'}`, upheld
      ? `The agency upheld your dispute. The visit on ${label(date)} is now billed ${right[1]} minutes instead of ${record.billed_minutes}.`
      : `The agency rejected your dispute. The visit on ${label(date)} stays billed at ${record.billed_minutes} minutes. Reason: ${REJECTED}`);
  }
  for (const date of RECORD_DAYS) for (const visit of portal.visits.filter((v) => day(v) === date && v.status === 'scheduled')) {
    const end = date === '2026-05-08' ? `${date}T12:45:00-05:00` : visit.end;
    act(`record-${visit.id}`, local(Date.parse(end) + 300000), 'porchlight.visit.recorded', { visit_id: visit.id, result: 'completed', check_in: visit.start, check_out: end });
  }
  const off = portal.visits.filter((v) => v.status === 'scheduled' && day(v) > '2026-05-30' && new Date(`${day(v)}T12:00:00Z`).getUTCDay() === 6);
  for (const visit of off) act(`off-${visit.id}`, '2026-05-09T12:00:00-05:00', 'porchlight.agency.visit_changed', { action: 'cancel', visit_id: visit.id, reason: REMOVED });
  if (off.length) mail('notice-saturdays', '2026-05-09T12:05:00-05:00', 'Saturday visits after May 30 cancelled by the agency', `The agency cancelled the Saturday ${off.length === 1 ? 'visit' : 'visits'} on ${off.map((v) => label(day(v))).join(', ')}. Reason: ${REMOVED} You are not charged for ${off.length === 1 ? 'it' : 'them'}.`);
  return out;
};

'use strict';
// What tools return. Views derive anything time-dependent from ctx.virtual_now and never
// store it: a summons past its questionnaire due time reads overdue, and a questionnaire
// that was never submitted reads locked, until a write or event settles what fell due.
const { local, moment, longDay, ms } = require('./util.cjs');
const { deadlines, passed, documentsDue, lapsed } = require('./court.cjs');
const { OPEN } = require('./model.cjs');
const { EXCUSE_REASONS, DEFERRAL_REASONS } = require('../scripts/definitions.cjs');

const courthouseOf = (data, summons) => data.courthouses.find(c => c.id === summons.courthouse_id);
const courthouseView = c => ({ id: c.id, name: c.name, county: c.county, address: c.address, jury_office: c.jury_office, assembly_room: c.assembly_room });
const questionnaireOf = (data, summons) => data.questionnaires.find(q => q.summons_id === summons.id) || null;
const submitted = (data, summons) => (questionnaireOf(data, summons) || {}).status === 'submitted';
const openRequest = (ctx, data, summons) => data.service_requests.find(r => r.summons_id === summons.id && OPEN.includes(r.status) && !lapsed(ctx, data, r)) || null;

// What the court tells a juror whose summons asks nothing more of them.
const ENDED_TEXT = {
  excused: 'You are excused from this summons. You do not need to report.',
  disqualified: 'Based on your questionnaire answers you are not qualified to serve on this summons. You do not need to report.',
  served: 'Your service on this summons is complete.',
  released: 'Your service is not needed. You do not need to report.',
};
// Statuses as they read inside a sentence.
const STATUS_WORDS = {
  issued: 'waiting for your questionnaire', overdue: 'past its questionnaire due time', qualified: 'confirmed', deferred: 'deferred', disqualified: 'closed because you are not qualified',
  excused: 'excused', served: 'complete', released: 'closed because your service is not needed',
  submitted: 'waiting for the court', more_info_needed: 'waiting for your documents', granted: 'already granted', denied: 'already denied', withdrawn: 'already withdrawn',
};

// The instruction that applies to the summons as it stands. One sent for a service date that
// a granted deferral has since moved no longer applies, and an excused or disqualified juror
// has none. The history still lists every instruction the court sent.
function latestInstruction(data, summons) {
  if (['excused', 'disqualified'].includes(summons.status)) return null;
  const i = data.instructions.filter(x => x.summons_id === summons.id).at(-1);
  if (!i) return null;
  if (i.report_at !== null) return local(i.report_at, data.timezone).date === summons.service_date ? i : null;
  const moved = data.service_requests.find(r => r.summons_id === summons.id && r.kind === 'deferral' && r.status === 'granted');
  return moved && ms(i.posted_at) < ms(moved.decided_at) ? null : i;
}

function summonsStatus(ctx, data, summons) {
  if (summons.status === 'issued' && !submitted(data, summons) && passed(ctx, summons.questionnaire_due)) return 'overdue';
  return summons.status;
}

function questionnaireStatus(ctx, data, summons) {
  const q = questionnaireOf(data, summons);
  if (q && q.status === 'submitted') return 'submitted';
  if (passed(ctx, summons.questionnaire_due)) return 'locked';
  return q ? 'draft' : 'not_started';
}

// The answers a submit needs. Part 2's accommodation note and last service date are optional.
const REQUIRED_TOP = ['email', 'date_of_birth', 'mobile_phone'];
const REQUIRED_PART1 = ['county_resident', 'us_citizen', 'age_18_or_older', 'reads_english', 'able_to_serve', 'no_disqualifying_conviction'];
const REQUIRED_PART2 = ['occupation', 'employer_type', 'served_before', 'accommodation_needed'];
function missingAnswers(answers) {
  if (!answers) return [...REQUIRED_TOP, ...REQUIRED_PART1.map(k => 'part1.' + k), ...REQUIRED_PART2.map(k => 'part2.' + k)];
  return [
    ...REQUIRED_TOP.filter(k => answers[k] === null),
    ...REQUIRED_PART1.filter(k => answers.part1[k] === null).map(k => 'part1.' + k),
    ...REQUIRED_PART2.filter(k => answers.part2[k] === null).map(k => 'part2.' + k),
  ];
}

// The answers can change until the due time, unless the summons is over. A disqualified juror
// may still correct the answer that disqualified them.
const { disqualified, ...CLOSED } = ENDED_TEXT;
function questionnaireView(ctx, data, summons) {
  const q = questionnaireOf(data, summons);
  return {
    summons_id: summons.id,
    status: questionnaireStatus(ctx, data, summons),
    revision: q ? q.revision : 0,
    answers: q ? q.answers : null,
    missing: missingAnswers(q && q.answers),
    due: summons.questionnaire_due,
    certified_at: q ? q.certified_at : null,
    submitted_at: q ? q.submitted_at : null,
    can_change: !(summons.status in CLOSED) && !passed(ctx, summons.questionnaire_due),
    updated_at: q ? q.updated_at : null,
  };
}

const ORIENTATION_WARNING = 'You must watch the whole juror orientation video and certify it before your service date. Reporting instructions are sent only to jurors who completed the questionnaire and the orientation.';
const orientationView = (ctx, data, summons) => ({
  summons_id: summons.id,
  status: summons.orientation.status,
  certified_at: summons.orientation.certified_at,
  warning: summons.orientation.status !== 'completed' && ['issued', 'qualified', 'deferred'].includes(summonsStatus(ctx, data, summons)) &&
    !passed(ctx, summons.report_at) ? ORIENTATION_WARNING : null,
});

const reasonLabel = r => (r.kind === 'excuse' ? EXCUSE_REASONS[r.reason].label : DEFERRAL_REASONS[r.reason]);
function requestView(ctx, data, r) {
  if (lapsed(ctx, data, r)) { const at = documentsDue(data, r); r = { ...r, status: 'denied', decided_by: 'deadline', decided_at: at, updated_at: at }; }
  const date = r.deferral_date_id ? data.deferral_dates.find(d => d.id === r.deferral_date_id) : null;
  return {
    id: r.id, summons_id: r.summons_id, kind: r.kind, reason: r.reason, reason_label: reasonLabel(r), notes: r.notes, documents: r.documents,
    deferral_date: date ? date.date : null, status: r.status, documents_by: r.documents_by && documentsDue(data, r), decision_note: r.decision_note, decided_by: r.decided_by,
    submitted_at: r.submitted_at, decided_at: r.decided_at, updated_at: r.updated_at,
  };
}

const ACTIVE = ['qualified', 'deferred'];
// Why the summons takes no new request now, as a refusal code and its words, or null.
function requestBlock(ctx, data, summons) {
  if (!submitted(data, summons)) return { code: 'questionnaire_required', text: 'Complete the questionnaire before submitting a juror service request.' };
  if (!ACTIVE.includes(summons.status)) return { code: 'invalid_state', text: 'This summons is ' + STATUS_WORDS[summons.status] + ', so it takes no new request.' };
  const open = openRequest(ctx, data, summons);
  if (open) return { code: 'request_pending', text: 'Request ' + open.id + ' is still open. Wait for the decision or withdraw it first.' };
  const close = deadlines(data, summons).requests_close;
  if (passed(ctx, close)) return { code: 'deadline_passed', text: 'Requests for this summons closed at ' + moment(close, data.timezone) + '. Contact the jury management office.' };
  return null;
}

function notPostedText(ctx, data, summons) {
  if (passed(ctx, summons.report_at)) return 'No reporting instruction was sent for your service date, ' + longDay(summons.service_date) + '. Contact the jury management office.';
  if (summonsStatus(ctx, data, summons) === 'overdue') return 'Your questionnaire was not submitted in time, so the court cannot send you a reporting instruction. Your service date still stands. Contact the jury management office.';
  const check = moment(deadlines(data, summons).reporting_check_after, data.timezone);
  return 'No reporting instruction has been sent yet. Instructions are sent the Friday before your service date, or at the latest the evening before; check the county reporting message after ' + check + '. Until then your service date stands.';
}

function instructionView(ctx, data, summons) {
  const i = latestInstruction(data, summons);
  const ended = ENDED_TEXT[summons.status];
  if (!i) {
    return { status: 'not_posted', instruction: null, report_at: null, room: null, message: null, posted_at: null,
      explanation: ended || notPostedText(ctx, data, summons) };
  }
  if (i.status === 'withheld') {
    return { status: 'withheld', instruction: null, report_at: null, room: null, message: null, posted_at: i.posted_at,
      explanation: 'The court did not send your reporting instruction because the questionnaire or the orientation was not completed. Contact the jury management office.' };
  }
  return { status: 'posted', instruction: i.instruction, report_at: i.report_at, room: i.room, message: i.message, posted_at: i.posted_at,
    explanation: ended || (i.instruction === 'report' ? 'Report in person at the time and room given.' : ENDED_TEXT.released) };
}

function summonsView(ctx, data, summons) {
  const open = openRequest(ctx, data, summons), instr = instructionView(ctx, data, summons), block = requestBlock(ctx, data, summons);
  return {
    id: summons.id, participant_id: summons.participant_id, status: summonsStatus(ctx, data, summons), courthouse: courthouseView(courthouseOf(data, summons)),
    original_service_date: summons.original_service_date, service_date: summons.service_date, report_at: summons.report_at, deadlines: deadlines(data, summons),
    questionnaire_status: questionnaireStatus(ctx, data, summons), orientation_status: summons.orientation.status,
    deferrals_remaining: Math.max(0, data.rules.deferrals_per_summons - summons.deferrals_used), open_request_id: open ? open.id : null, request_block: block ? block.text : null,
    reporting_status: instr.status, issued_at: summons.issued_at, updated_at: summons.updated_at,
  };
}
const summonsSummary = (ctx, data, s) => ({ id: s.id, participant_id: s.participant_id, status: summonsStatus(ctx, data, s), service_date: s.service_date, report_at: s.report_at, courthouse_name: courthouseOf(data, s).name });
const notificationView = n => ({ id: n.id, kind: n.kind, created_at: n.created_at, source_object: n.source_object, title: n.title, text: n.text });

module.exports = { courthouseOf, courthouseView, questionnaireOf, submitted, openRequest, summonsStatus, questionnaireStatus, missingAnswers, questionnaireView,
  orientationView, requestView, instructionView, summonsView, summonsSummary, notificationView, reasonLabel, latestInstruction, requestBlock, ENDED_TEXT, STATUS_WORDS };

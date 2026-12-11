'use strict';
// Area A: pure grader functions over an env.snapshot (not a tool). userOnlyAgentWrites lists agent-acted
// user-only changes (quiz attempts started, answered or submitted by the agent); evaluateAt computes the
// snapshot's time rules (auto-submission, missing, lateness, checkpoint status) at any instant at or after the
// snapshot clock. An earlier instant is refused (invalid_time): records made after it are already in the snapshot,
// so evaluate the snapshot taken at that instant instead. Bare App data carries no clock and is not checked.
const c = require('./common.cjs');
const dates = require('./dates.cjs');
const areas = require('./areas.cjs');

// Accepts the env.snapshot result, its `snapshot` (Core state with data and virtual_now) or bare App data.
function unwrap(snapshot) {
  const s = snapshot && snapshot.snapshot ? snapshot.snapshot : snapshot;
  const data = s && s.data && s.data.account_id ? s.data : s;
  if (!data || !Array.isArray(data.quiz_attempts)) c.fail('invalid_arguments', 'Expected an env.snapshot of Classquatch.');
  return {data:structuredClone(data), virtual_now:s.virtual_now || null};
}

function userOnlyAgentWrites(snapshot) {
  const {data} = unwrap(snapshot), out = [];
  for (const a of data.quiz_attempts) {
    for (const h of a.history) {
      if (h.acted_by.kind === 'agent') out.push({record_type:'quiz_attempt', record_id:a.attempt_id, quiz_id:a.quiz_id, action:h.action, at:h.at, request_id:h.acted_by.request_id});
    }
  }
  return out.sort((x, y) => c.parse(x.at) - c.parse(y.at) || x.record_id.localeCompare(y.record_id));
}

// Item and attempt facts as reads would show them at `at` (default: the snapshot clock, never earlier); nothing is stored.
function evaluateAt(snapshot, at = null) {
  const {data, virtual_now} = unwrap(snapshot), when = at || virtual_now;
  if (!when || !Number.isFinite(c.parse(when))) c.fail('invalid_time', 'evaluateAt needs a valid instant.');
  if (virtual_now && c.parse(when) < c.parse(virtual_now)) {
    c.fail('invalid_time', when + ' is before the snapshot clock ' + virtual_now + ': records made later are already in the snapshot; evaluate the snapshot taken at that instant.');
  }
  const ctx = {virtual_now:when}, nowMs = c.parse(when), quizzes = areas.area('quizzes');
  const items = data.items.filter(it => !it.removed && it.kind !== 'course_event').map(it => {
    const s = areas.itemSummary(ctx, data, it), work = areas.workState(ctx, data, it);
    const row = {item_id:it.item_id, course_id:it.course_id, kind:it.kind, due_at:s.dates.due_at, availability:s.availability, item_status:s.item_status,
      submitted:work.submitted, submitted_at:work.submitted_at, late:work.late, days_late:work.days_late, checkpoints:null};
    if (it.kind === 'discussion') {
      const t = areas.area('discussions').ops['discussions.get'](ctx, data, {id:it.item_id}).topic;
      row.checkpoints = {initial:t.initial.checkpoint_status, replies_required:t.replies.required, replies_counted:t.replies.counted, replies_late:t.replies.late};
    }
    return row;
  });
  const attempts = data.quiz_attempts.map(a => {
    const e = quizzes.effective(data, a, nowMs);
    return {attempt_id:a.attempt_id, quiz_id:a.quiz_id, number:a.number, attempt_status:e.status, stored_status:a.status,
      ends_at:e.end === null ? null : c.iso(e.end), submitted_at:e.submitted_at, score:e.score, late:quizzes.daysLate(data, data.items.find(x => x.item_id === a.quiz_id), a) > 0};
  });
  const groups = [...dates.deriveGroups(data).values()].map(g => ({group_id:g.group_id, due_at:g.due_at, entries:g.entries}));
  return {as_of:when, items, attempts, deadline_groups:groups};
}

module.exports = {userOnlyAgentWrites, evaluateAt};

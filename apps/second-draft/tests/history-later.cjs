'use strict';
// Changes that happen only after `CUTOFF` (2025-10-01 12:00 in New York): a later saved version, a later comment,
// a later status change of a comment that is still open at the cutoff, a later course message, a later policy
// change and a different later grade. Used by tests/history.cjs and scripts/history-readback.cjs to show that the
// bundle and every Agent read at the cutoff are the same with or without them.
const {wall} = require('../scripts/build-history.cjs');

const CUTOFF = '2025-10-01T12:00:00-04:00';
const CHANGES = [
  'one more saved version of an assignment posted before the cutoff',
  'a later instructor comment on a version saved before the cutoff',
  'a later status change for a comment still open at the cutoff',
  'a later course message',
  'a later AI-policy change',
  'a different later grade'
];
const ms = iso => Date.parse(iso), T = ms(CUTOFF);

function laterChanges(timeline) {
  const t = structuredClone(timeline);
  const visible = t.assignments.filter(a => ms(a.posted_at) <= T && t.courses.some(c => c.id === a.course_id && ms(c.added_at) <= T));
  const target = visible.find(a => t.versions.some(v => v.assignment_id === a.id && ms(v.saved_at) <= T));
  const last = t.versions.filter(v => v.assignment_id === target.id).sort((x, y) => x.number - y.number).pop();
  t.versions.push({...structuredClone(last), id: 'hv999', number: last.number + 1, saved_at: wall('2025-10-08T21:00')});
  const early = t.versions.find(v => v.assignment_id === target.id && ms(v.saved_at) <= T), para = early.paragraphs[0];
  t.comments.push({id: 'h-later-c1', assignment_id: target.id, version_id: early.id, paragraph_id: para.id, quote: para.sentences[0].text, from: 'instructor',
    criterion_id: null, text: 'A later comment.', posted_at: wall('2025-10-09T10:00'), status: 'open', updated_at: wall('2025-10-09T10:00'), replies: []});
  const pending = t.comments.find(c => ms(c.posted_at) <= T && ms(c.updated_at) > T);
  if (pending) pending.updated_at = new Date(ms(pending.updated_at) + 86400000).toISOString();
  const course = t.courses.find(c => ms(c.added_at) <= T);
  t.messages.push({id: 'h-msg-later', course_id: course.id, author: 'instructor', in_reply_to: null, text: 'A later message.', at: wall('2025-10-10T08:00')});
  t.policies.push({id: 'hpol-999', course_id: course.id, at: wall('2025-10-10T09:00'), allowed: ['plan']});
  const grade = t.grades.find(g => ms(g.at) > T);
  grade.levels[0].level = 1;
  return t;
}

module.exports = {CUTOFF, CHANGES, laterChanges};

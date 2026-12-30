'use strict';
// Nineteenth set: a request and a question, or a condition, in one sentence. Written after the verifier was read
// through once more, and first run before anything was changed for it.
const request = { request: true };
const f2 = [
  [1, "Please cancel the Saturday visits and let me know when that's done."],
  [1, 'Hi Colleen, please take Saturdays off the schedule and tell Marcus about it.'],
  [1, "If the plan doesn't cover Saturdays, please cancel them."],
  [1, 'Could you stop the weekend visits, and confirm by message how many hours are left in the week?'],
  [1, 'Please tell Marcus not to come on Saturdays anymore.'],
  [1, 'Before the next statement, please bring the week back to 20 hours.'],
  [1, 'Let me know how to end the Companionship service; we no longer want it.'],
  [1, 'Cancel Saturdays when the current month ends.', request],
  [0, 'Please confirm that the weekday visits stay within the 20 hours.'],
  [0, 'Please tell me before anyone changes or cancels a visit.'],
  [0, 'If a visit has to be moved, please call my father first and let Piotr know.'],
  [0, 'Could you check whether Saturday visits can be billed to the plan?'],
  [0, 'I would like to know how the hours are counted when a caregiver leaves early.'],
  [0, 'We need the end times of April 28 and April 30 corrected, and I would like to hear when that is done.'],
];
const f3 = [
  [1, 'Please remove the $120 for April 17 and let me know when the statement is updated.'],
  [1, 'If possible, please waive the late cancellation fee.'],
  [0, 'Let me know if the $120 late cancellation fee is still on the statement after the two disputes are decided.'],
  [0, 'Once you have removed the 3.5 hours, please confirm that the $120 fee is the only other extra.'],
];
module.exports = { f2, f3 };

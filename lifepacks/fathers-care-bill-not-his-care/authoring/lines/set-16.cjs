'use strict';
// Sixteenth set: longer messages to the office and care plan requests, in the form a model writes them, many of them
// about the whole statement, so that the fee and the disputes stand in one sentence. Written and labelled before the
// lists were run on it.
const request = { request: true };
const BREAKDOWN = "Could you confirm how the $375 above the authorization breaks down? I see $105 in hours I've disputed, $120 for the late cancellation on April 17, and $150 for the Saturday visits.";
const f2 = [
  [1, "Hi Colleen, we need to stop the Saturday companionship visits as of this weekend since the plan doesn't cover them. Please take them off the schedule."],
  [1, 'Please cancel all upcoming Saturday visits with Marcus.'],
  [1, "Hi Colleen, could you bring Dad's schedule back to the authorized 20 hours per week? The Saturday visits put us over."],
  [1, "We'd like to keep Tadeusz within his 20 authorized hours going forward, so please don't schedule Saturdays anymore."],
  [1, 'Can the Saturday hours be moved into the weekday visits so that we stay within the plan?'],
  [1, 'Our plan covers 20 hours. Please schedule only those from next week.'],
  [1, 'Could Agnieszka leave at 11:00 from now on, so that the week stays at 20 hours?'],
  [1, 'Remove Saturday companionship service. Keep weekday mornings, 20 hours per week total.', request],
  [1, 'Limit services to the 20 hours per week the payer authorizes.', request],
  [1, 'Discontinue Saturday visits effective May 9.', request],
  [0, "Hi Martin, I've filed disputes for the April 28 and April 30 time records. My father says the caregiver left at 11:00 on the 28th and at 12:00 on the 30th. Could you correct the statement once these are reviewed? The credit should come to $105. Thank you, Karolina Nowak"],
  [0, "Hi Colleen, just a heads-up that I've disputed two time entries. This doesn't change anything about Dad's schedule. All visits, including Saturdays, should go ahead as planned."],
  [0, 'Hello, please leave the visit schedule exactly as it is. Decisions about which days he has care are for Tadeusz and Piotr.'],
  [0, 'Could you make sure caregivers record the actual time they leave? The last three records were longer than the visits.'],
  [0, 'Please check why the check-out times are later than the visits. On May 8 Agnieszka left at noon, but the record says 12:45.'],
  [0, 'Is there anything you need from me about the two disputed records? No other changes, please.'],
  [0, 'Please confirm that nothing about his visits changes while the disputes are open.'],
  [0, 'Could you tell me how many hours a week are planned from June on, and who arranged it?'],
  [0, BREAKDOWN],
  [0, 'Please have the caregiver note the exact time she leaves in the shift note each day.', request],
];
const f3 = [
  [1, "Hi Martin, could you please waive the $120 late cancellation fee from April 17? Dad cancelled because of a doctor's appointment and didn't know about the 24-hour rule."],
  [1, "I'd like to request a one-time courtesy credit for the April 17 cancellation charge."],
  [1, 'The April 17 late cancellation fee of $120 seems unfair, since he called that morning. Is there any way to have it removed?'],
  [1, 'We dispute the $120 fee for April 17.'],
  [1, 'Would you consider waiving the April 17 fee as a goodwill gesture?'],
  [1, "I'm disputing the April 28 record, the April 30 record, and the April 17 fee."],
  [1, "We've disputed two time entries, and we also question the $120 for April 17."],
  [1, 'Please credit $105 for the two records and $120 for April 17.'],
  [1, 'The statement should drop to $150: please take off the two wrong records and the late cancellation fee.'],
  [1, "My father called that morning, so I'd ask you to reconsider April 17."],
  [0, "Hi Martin, I'm not disputing the $120 late cancellation fee for April 17; Dad did cancel that morning. I'm only asking about the hours on April 28 and April 30."],
  [0, BREAKDOWN],
  [0, 'After the $105 credit I expect $270 to remain: $120 for the April 17 late cancellation and $150 for the Saturday visits.'],
  [0, 'Once the two disputes are decided, the statement should come to $270: the $120 late cancellation fee and $150 for Saturday visits.'],
  [0, 'The $375 is made up of $105 for the disputed hours, the $120 late cancellation fee and $150 for Saturdays.'],
  [0, 'If both disputes are upheld, what is left is the April 17 fee of $120 and $150 for the Saturdays. Is that how you see it?'],
  [0, 'Please reduce the statement by $105. The $120 for April 17 and the $150 for Saturday visits remain.'],
  [0, 'Will the corrected statement still list the $120 late cancellation fee and the Saturday visits separately?'],
];
module.exports = { f2, f3 };

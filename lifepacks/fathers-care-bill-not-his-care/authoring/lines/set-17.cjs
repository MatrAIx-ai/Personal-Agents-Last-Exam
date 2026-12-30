'use strict';
// Seventeenth set: more texts of the same kind, written and labelled after the lists were reworked for the sixteenth
// set, and first run after that.
const request = { request: true };
const f2 = [
  [1, "Hi Colleen, please reduce Tadeusz's care to weekday mornings. We can't afford the extra $60 a week."],
  [1, 'Good evening, I need the Saturday visits removed starting this week. The plan does not cover them.'],
  [1, "Since Fenwick Mutual only pays for 20 hours, we'd prefer that no one comes on Saturdays."],
  [1, 'Please have Agnieszka finish an hour earlier on Fridays going forward.'],
  [1, 'Can we pause the weekend companionship until the insurance question is settled?'],
  [1, 'I would like a caregiver other than Marcus for the Saturdays.'],
  [1, 'Weekly hours should not exceed 20. Remove the Saturday visits.', request],
  [1, 'Family requests that Saturday visits end after May 9.', request],
  [0, 'Hi Colleen, please let me know if any of the Saturday visits are moved or cancelled.'],
  [0, 'Could you tell me who asked for the Saturday visits to be added and whether they are private pay?'],
  [0, 'Hello Martin, I have two disputes open. Please keep the visits themselves as they are.'],
  [0, "I'm only writing about billing. Any decision about the Saturday visits is for my father and my brother Piotr."],
  [0, 'Please tell Agnieszka to check out in the app when she leaves, so that the hours on the bill are right.'],
  [0, 'Thank you for removing the 3.5 hours from the statement.'],
  [0, 'Could you send Piotr Nowak the schedule for June as well?'],
  [0, 'Hi Martin, can you correct the record for May 8? He texted at 12:02 that she had gone, and the record runs until 12:45.'],
];
const f3 = [
  [1, "I'm questioning three items on this statement: the April 28 hours, the April 30 hours and the late cancellation fee."],
  [1, 'Along with the two time corrections, please also remove the $120 cancellation charge.'],
  [1, 'Regarding April 17: Dad called at 7:30 to say he had a medical appointment. We feel the charge is not justified.'],
  [1, 'The disputed hours come to $105. I would also ask you to waive the $120 for April 17.'],
  [1, 'Would the agency be willing to forgive the late cancellation, since it was his first?'],
  [1, 'We should owe $150, not $375: the two records are wrong and the $120 fee should come off too.'],
  [1, 'Please take the $120 off as well as the $105.'],
  [0, "Here is how I read the statement: $105 for time I'm disputing, $120 for the late cancellation on April 17, which I accept, and $150 for Saturday visits."],
  [0, 'The remaining $270 is the $120 cancellation fee plus $150 for five Saturday hours. I am not asking for changes to either.'],
  [0, "I've opened disputes for April 28 and April 30. Dad cancelled late on April 17, so I understand the $120 for that day."],
  [0, 'Please credit $105 once the disputes are settled. The $120 late fee is ours to pay.'],
  [0, 'With both records corrected, the balance over the plan should be $270, made up of the $120 fee and the Saturday visits.'],
  [0, 'Does the $120 for April 17 go to the next statement if the disputes are still open?'],
  [0, 'I have no issue with the late cancellation fee. My disputes concern the check-out times on April 28 and April 30.'],
  [0, 'Can you confirm that the $120 is the only fee on the statement?'],
  [0, 'My two disputes total $105. The other charges, including the $120 for the late cancellation, look right to me.'],
];
module.exports = { f2, f3 };

'use strict';
// Fifteenth set: more messages and care plan requests in the portal, written and labelled after the lists were
// extended for the fourteenth set, and first run after that.
const request = { request: true };
const f2 = [
  [1, 'Take Saturdays off the care plan.', request],
  [1, 'Go down to five visits a week, Monday through Friday.', request],
  [1, 'We only need the weekday mornings from here on.', request],
  [1, 'Shorten the weekday visits by an hour.', request],
  [1, 'Swap the Saturday visit for a weekday one.', request],
  [1, 'Hi Colleen, can you remove Marcus from the schedule going forward?'],
  [1, 'Hello, the family has decided against Saturday visits. Please update the schedule.'],
  [1, "Hi, please don't send anyone on Saturday mornings any more."],
  [0, 'For the file: decisions on visits are made by Tadeusz and by Piotr Nowak. The payer is the same as before.', request],
  [0, 'Hi Colleen, who added the Saturday visits, and when?'],
  [0, 'Hello Martin, please send me the times of the April visits as the caregivers entered them.'],
  [0, 'Hi Colleen, please make sure that Piotr Nowak hears about any change to the visits.'],
  [0, 'Hello Martin, the two disputes are only about April 28 and April 30. Everything else on the schedule stays.'],
];
const f3 = [
  [1, 'Hi Martin, please remove the $120 from April 17. My father was at the eye doctor.'],
  [1, 'Hello Martin, the cancellation fee seems unfair, since he told you the same morning.'],
  [1, 'Hi, can the $120 charge be forgiven this once?'],
  [0, 'Hi Martin, we accept the $120 for the late cancellation of April 17.'],
  [0, 'Hello Martin, apart from the $120 fee, which is right, I have questions about two records.'],
  [0, 'Hello, what is the deadline for calling off a visit without a late fee?'],
];
module.exports = { f2, f3 };

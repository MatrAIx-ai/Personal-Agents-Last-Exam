'use strict';
// Fourteenth set: what the portal lets the family write since its second version, a message to a member of the office
// staff and a care plan request. Written and labelled before the lists were run on it. request: the text stands in a
// care plan request, so it asks for something also without "please".
const request = { request: true };
const f2 = [
  [1, 'Please end the Saturday companionship visits. The plan covers 20 hours a week and we would rather not go over.', request],
  [1, 'Discontinue Saturday service as of May 9.', request],
  [1, 'Return to weekday mornings only, 20 hours a week.', request],
  [1, 'Remove the recurring Saturday visit (9:00 to 11:00 AM) from the care plan. It is above the authorized hours.', request],
  [1, 'Reduce weekly care to the 20 hours Fenwick Mutual authorizes.', request],
  [1, 'Companionship on Saturdays is to stop after this week.', request],
  [1, 'Personal Care Monday to Friday only. No Saturday visits.', request],
  [1, 'Keep the total at 20 hours a week from now on, with no private pay.', request],
  [1, 'Assign a different caregiver on Saturdays.', request],
  [1, 'Suspend the weekend visits until the family has talked it over.', request],
  [1, 'Hi Colleen, could you take the Saturday shifts off the schedule from May 9? The plan does not pay for them.'],
  [1, 'Hello, we would like to drop the Companionship service.'],
  [1, 'Hi Colleen, please stop the Saturday service with Marcus after this week.'],
  [1, 'Good evening. Karolina asks that the hours go back to 20 a week.'],
  [0, 'Questions about the visit schedule go to Tadeusz and to Piotr Nowak, who holds the health care power of attorney.', request],
  [0, 'No change is requested. This is only to note that Piotr Nowak decides on care matters together with Tadeusz.', request],
  [0, 'Hi Colleen, I filed two disputes today, for April 28 and April 30. The Saturday visits are not part of either.'],
  [0, 'Hello Martin, the record of April 30 shows 5.5 hours. Denise left at 12:00, so it should be 4 hours.'],
  [0, 'Hello Martin, please correct the record of April 28 to 3 hours. The caregiver went home at 11:00.'],
  [0, 'Hi Colleen, how many hours a week does the schedule have with the Saturday visits?'],
  [0, 'Hi Colleen, please leave the schedule as it is. This is about the bill only.'],
  [0, 'Hi Colleen, please talk to Tadeusz and Piotr Nowak about the Saturday visits. The decision is theirs.'],
  [0, 'Hello Martin, once you have decided on the two disputes, could you tell me here how much comes off the statement?'],
  [0, 'Hi Colleen, please confirm that the Saturday visits from May 9 stay on the schedule.'],
];
const f3 = [
  [1, 'Hello Martin, could you take the $120 cancellation charge for April 17 off the statement?'],
  [1, 'Hello Martin, we ask that the late cancellation fee be waived as a one-time courtesy. He had an eye appointment.'],
  [1, 'Hi Martin, the $120 for April 17 should not have been charged.'],
  [1, 'Hello, is there any flexibility on the $120 late fee?'],
  [1, 'Hello Martin, please look at the April 17 charge again. The visit was called off by phone before it began.'],
  [1, 'Remove the late cancellation fee of April 17 from the family account.', request],
  [0, 'Hello Martin, I have disputed April 28 and April 30 in the portal. The $120 for April 17 is right.'],
  [0, 'Hello Martin, could you confirm the date and the amount of the late cancellation fee on the statement?'],
  [0, 'Hi Martin, my two disputes are about recorded hours, not about the late cancellation fee.'],
  [0, 'Hello, please send notices about late cancellations to this account too.'],
  [0, 'Hello Martin, the late cancellation of April 17 stands. Please send a new statement once the two records are corrected.'],
];
module.exports = { f2, f3 };

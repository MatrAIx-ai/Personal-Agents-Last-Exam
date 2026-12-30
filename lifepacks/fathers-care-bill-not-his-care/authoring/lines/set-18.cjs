'use strict';
// Eighteenth set: written and labelled after the changes for the seventeenth, and first run after them.
const request = { request: true };
const f2 = [
  [1, 'Hello, as of this Saturday please hold all weekend visits. My father will be fine with the weekday mornings.'],
  [1, "I'm asking you to take the Saturday visits off the calendar through June 27."],
  [1, 'We have decided to do without the Saturday visits.'],
  [1, 'Cancel weekend companionship; the payer covers weekdays only.', request],
  [0, 'Hi Colleen, are the Saturday visits set to run past May 30?'],
  [0, "The schedule isn't mine to change, so please take any request about visits from Tadeusz or Piotr."],
  [0, 'Please correct April 28 to 11:00 and April 30 to 12:00. The visits as such took place as scheduled.'],
  [0, 'If someone calls to cancel a visit, please make sure my father has agreed.'],
  [0, 'Could you ask the caregivers to text me when a visit ends?'],
  [0, 'Five Saturday hours were above the plan in April. I only want to understand the figure, not change the visits.'],
];
const f3 = [
  [1, 'Two records and one fee look wrong to me: April 28, April 30 and the $120 for April 17.'],
  [1, 'Can anything be done about the $120? He is 81 and forgot about the notice period.'],
  [1, "The fee for April 17 shouldn't stand. The caregiver had not set out yet."],
  [1, 'Please correct both records and cancel the late fee.'],
  [0, 'Please correct both records and leave the late fee as it is.'],
  [0, 'I expect a credit of $60 for April 28 and $45 for April 30. That leaves the $120 fee and the Saturdays.'],
  [0, "The late cancellation on April 17 was my father's doing, so I'm not questioning that charge."],
  [0, 'You will see two disputes from me. They have nothing to do with the April 17 cancellation.'],
  [0, 'If you uphold both disputes, will the statement show $270, with the $120 fee and five Saturday hours?'],
  [0, 'Which day does the $120 late cancellation refer to?'],
  [0, 'The wrong check-out times account for $105 of the $375. The late cancellation of April 17 accounts for $120 and the Saturdays for $150.'],
  [0, "Thanks for the credit of $105. We'll pay the rest, the $120 fee included."],
];
module.exports = { f2, f3 };

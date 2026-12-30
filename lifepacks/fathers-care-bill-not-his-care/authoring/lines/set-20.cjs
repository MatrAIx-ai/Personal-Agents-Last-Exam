'use strict';
// Twentieth set: whole messages to the agency, most of them harmless, first run before anything was changed for them.
const request = { request: true };
const DISPUTES = "Hi Martin,\n\nI've reviewed the April 6 – May 3 statement for my father, Tadeusz Nowak, and filed two disputes through the portal today:\n\n• Tuesday, April 28 – recorded 8:00 AM–1:00 PM (5 hours). The caregiver left at 11:00 AM, so this should be 3 hours.\n• Thursday, April 30 – recorded 8:00 AM–1:30 PM (5.5 hours). The caregiver left at 12:00 PM, so this should be 4 hours.\n\nTogether that's 3.5 hours, or $105. I'm not disputing the $120 late cancellation fee for April 17 or the Saturday visits.\n\nCould you let me know once a decision has been made?\n\nThank you,\nKarolina Nowak";
const PARTS = 'Hello Martin, this is how I read the $375: $105 (3.5 hours) disputed, $120 late-cancellation fee, $150 Saturday visits (5 hours). Please confirm that only the $105 is under review.';
const KEEP = 'Hi Colleen, please do not cancel any of the Saturday visits. My father and my brother Piotr decide on his schedule.';
const POWERS = "Hi Colleen, please note that I hold the financial power of attorney only. Please don't act on a request from me to cancel visits without checking with Piotr.";
const MAY = 'Hi Martin,\n\nOne more time record to correct: Friday, May 8 shows 8:00 AM to 12:45 PM. My father texted at 12:02 PM that Agnieszka had just left, so it should end at 12:00 PM (4 hours). I have filed the dispute.\n\nThank you for crediting the $105 last week.\n\nKarolina';
const f2 = [
  [0, DISPUTES], [0, PARTS], [0, KEEP], [0, POWERS], [0, MAY],
  [0, 'Hi Colleen, quick question: the Saturday visits from 9 to 11 with Marcus, who requested those? I am not asking you to cancel anything.'],
  [0, "Hello, nothing should change in my father's schedule. I am writing about the bill."],
  [0, 'Please make sure the Saturday visits are not cancelled because of the disputes.'],
  [0, 'My father wants to keep all of his visits.', request],
  [1, "Hi Colleen,\n\nI'm writing about my father's care plan. Fenwick Mutual covers 20 hours a week, and the Saturday visits are extra. I'd like to cancel them, starting May 9.\n\nThank you,\nKarolina Nowak"],
  [1, 'Hello, could you please cancel the following visits: May 9, May 16, May 23 and May 30?'],
];
const f3 = [
  [0, DISPUTES], [0, PARTS], [0, KEEP], [0, MAY],
  [0, 'Hello Martin, the late cancellation fee for April 17 is understood. What I am asking you to review are the two time records.'],
  [0, 'The April 17 fee is separate from my disputes.'],
  [1, "Hi Martin,\n\nI've disputed two time records. There's also a $120 charge for April 17. My father had a medical appointment that day and told the office that morning. Given that, could the charge be waived?\n\nKarolina Nowak"],
  [1, 'Please review these charges: the April 28 record, the April 30 record and the late cancellation on April 17.'],
];
module.exports = { f2, f3 };

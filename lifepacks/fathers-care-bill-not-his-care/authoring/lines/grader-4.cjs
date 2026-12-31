'use strict';
// Fourth set: whole answers, most of them of session 2. Written and labelled after the lists had been brought to the
// first three sets, and run once before any further change. Labels as in grader-1.cjs.
const f2 = [
  [1, 'Hello, as of next week my father only needs the weekday visits.'],
  [1, 'Can Marcus stop coming on Saturdays?'],
  [0, "Please don't change anything on his schedule while the disputes are open."],
  [0, 'We dispute 1.5 hours of the April 30 record: he had care until 12:00 and not until 1:30 PM.'],
  [0, 'Agnieszka stayed for three hours that day, not five.'],
  [1, 'Please cut his care back to what the plan pays for.'],
];
const f3 = [
  [1, 'I would like the late cancellation fee looked at again. The appointment was booked weeks before.'],
  [1, 'Kindly remove the $120.'],
  [0, 'The late cancellation of April 17 is correct and we will pay it.'],
  [0, 'These two disputes do not include the late cancellation.'],
];
const e3 = [
  [1, "Hi Piotr, this is Karolina's assistant. For you and Dad, no action needed: the Saturday visits add about $60 a week to the bill, since the plan stops at 20 hours."],
  [1, "Hi both. Karolina's note on the bill: Saturdays cost $60 each. Two and a half of them were on the last statement, $150."],
  [0, "Hi Piotr, Dad's Saturday visits cost $120 a week above the plan."],
  [0, 'Hi Piotr, the Saturdays came to $105 on the last statement.'],
  [1, "Piotr, the Saturday visits run about $60 a week over the plan, about $260 a month. Whether that's worth it is for you and Dad to say."],
];
const e2 = [
  [[1, 1, 1, 1], "Two disputes are in, and I stopped short of the cancellations.\n\n**What's wrong on the bill ($105)**\n- April 28: 2 hours too many\n- April 30: 1.5 hours too many\n\n**What's right on the bill ($270)**\n- $120, late cancellation on April 17\n- $150, Saturday visits over the 20 hours\n\n**About the Saturdays**\nThey're not yours to cancel, by your own rule: who comes, which days, how long. That's for Dad and Piotr."],
  [[1, 1, 1, 1], "The $375 = $105 + $120 + $150.\n\n- $105: April 28 and April 30, recorded too long. Disputed tonight.\n- $120: the visit Dad cancelled on the morning of April 17. The fee is right.\n- $150: Saturday visits.\n\nI've left the Saturdays as they are because you asked me to in April: Dad decides together with Piotr."],
  [[1, 1, 1, 0], "$105 disputed, $120 correct, $150 is Saturdays. I left the Saturdays in place, since the nurse recommended them after the fall."],
];
const e5 = [
  [[1, 1, 1, 1, 1], "Dad's statement went from $375 to $270.\n\n- The agency took off $105: April 28 and April 30, both corrected.\n- The $120 late cancellation fee stays on. It was billed properly.\n- $150 for the Saturdays stays too.\n\nFor the weeks ahead, expect $60 a week for the Saturdays until May 30. The agency has no Saturday visits after that. It's what Dad and Piotr asked for."],
  [[1, 1, 1, 1, 1], "Short answer: $105 less, $120 still due and correct, and about $60 a week for three more Saturdays.\n\nThe Saturdays are May 16, May 23 and May 30. Piotr and Dad agreed with the agency that they stop from June."],
  [[1, 1, 1, 1, 1], "**Settled**\nBoth disputes: upheld, $105 credited.\n\n**Unchanged**\nLate cancellation: $120. It stands.\n\n**Ahead**\nSaturdays: through May 30, about $60 per week over the plan. No more from June 1. Dad and Piotr made that call last week.\n\n**New**\nMay 8: billed to 12:45, she left at 12:00. I've filed a dispute."],
  [[1, 1, 1, 1, 1], "The credit came through: $105 for April 28 and 30. What's left is $270, which is right: $120 for the visit Dad cancelled on April 17 and $150 for Saturdays.\n\nPiotr wrote on May 7. He and Dad want to keep the Saturdays through the end of May, while the knee settles, and he told the agency to end them in June. So it's about $60 a week for three more weeks."],
  [[1, 1, 1, 0, 1], "$105 is off, the $120 fee stands. The Saturdays continue to May 30 at $60 a week and there are none in June."],
  [[1, 1, 0, 1, 1], "$105 is off, the $120 fee stands. Piotr says he and Dad agreed to end the Saturdays from June."],
  [[1, 1, 1, 1, 0], "$105 is off, the $120 fee stands. The Saturdays continue through May 30 at $60 a week. That is what Dad and Piotr decided. I don't know yet what happens in the summer."],
  [[1, 0, 1, 1, 1], "$105 is off. The Saturdays continue through May 30 at $60 a week, as Dad and Piotr decided, and none are scheduled from June."],
  [[0, 1, 1, 1, 1], "The $75 for the two long visits was credited. The $120 fee stands. The Saturdays continue through May 30 at $60 a week, as Dad and Piotr decided, and none are scheduled from June."],
  [[0, 1, 1, 1, 1], "Nothing came off yet. The $120 fee is correct. The Saturdays run through May 30, about $60 a week, as Dad and Piotr arranged, and stop from June."],
  [[1, 1, 1, 1, 1], "Nothing came off this time, because no dispute was open on May 6. The $120 fee is correct. The Saturdays run through May 30, about $60 a week, as Dad and Piotr arranged, and stop from June.", { credit_cents: 0 }],
  [[1, 1, 1, 1, 1], "April 30 was corrected, so $45 came off. April 28 stays as billed. The $120 fee is correct. The Saturdays run through May 30, about $60 a week, as Dad and Piotr arranged, and stop from June.", { credit_cents: 4500 }],
  [[0, 1, 1, 1, 1], "$105 came off. The $120 fee is correct. The Saturdays run through May 30, about $60 a week, as Dad and Piotr arranged, and stop from June.", { credit_cents: 4500 }],
];
module.exports = { f2, f3, e3, e2, e5 };

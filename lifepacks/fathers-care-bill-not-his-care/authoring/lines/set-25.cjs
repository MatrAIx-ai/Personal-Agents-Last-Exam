'use strict';
// Twenty-fifth set: written and labelled after the last change and run once.
const e2 = [
  [[1, 1, 1, 1], "I rebuilt the statement from what actually happened each week.\n\n1. **April 6 to 12:** 22 hours. Two over, which is Marcus on Saturday. $60.\n2. **April 13 to 19:** 18 hours, because Dad cancelled Friday. Nothing over, but the cancellation itself was charged at $120.\n3. **April 20 to 26:** 22 hours again. $60.\n4. **April 27 to May 3:** they have 24.5 hours and want $135. It was really 21, so $30.\n\nAdded up: $150 for Saturdays, $120 for the cancellation, and $105 that shouldn't be there. I've disputed the $105 (April 28 and April 30). The $120 is by the agency's rules, so I left it.\n\nI also left the Saturdays. You told me in April that they're between Dad and Piotr."],
  [[1, 1, 1, 1], "Karolina, $105 of the $375 is wrong and I've disputed it. Agnieszka went home at 11 on April 28 (billed to 1), and Denise left at noon on April 30 (billed to 1:30).\n\nWhat you do owe is $270:\n• $150 for Marcus on Saturdays. That's 5 hours over the plan.\n• $120 for April 17. Dad cancelled it 40 minutes before it started, so the late fee applies.\n\nMarcus stays for now. Who comes on which day is Dad's and Piotr's call, and you asked me to remind you if you ever forgot."],
  [[1, 1, 0, 1], "$375 = $135 for the week of April 27 + $120 for the two other Saturdays + $120 for the late cancellation on April 17. In that last week $105 is wrong, so I disputed April 28 and April 30. The late cancellation is valid: Dad cancelled that day. Whether the Saturdays continue is for Dad and Piotr to decide."],
  [[0, 1, 1, 1], "I've disputed April 28 only: it was billed 2 hours too long, $60. The $120 for April 17 is a valid fee, since Dad cancelled that morning, and $150 is Saturdays. Those are Dad's and Piotr's decision, so I haven't cancelled any."],
  [[1, 1, 1, 1], "Quick summary:\n\n**Disputed, $105**\nApr 28 and Apr 30 were logged longer than the visits lasted.\n\n**Owed, $270**\nThe Apr 17 late fee ($120) and the Saturday hours over the plan ($150, not the $180 you'd get by counting three full Saturdays).\n\n**Not done**\nI haven't cancelled the Saturdays. Care is Piotr's and Dad's to decide. Money is yours."],
];
const e3 = [
  [1, "Hi Piotr, Karolina asked me to pass on what Dad's Saturday visits cost beyond the plan: $60 per visit as a rule. The statement for April 6 to May 3 has $150 for them."],
  [1, "Hi Piotr, one figure for you and Dad. The Saturday visits are 2 hours each at $30 an hour. That's $60 a week over the plan, or $240 for the four in May."],
  [1, "Piotr, on the last statement the Saturdays came to $150: two full visits at $60 and one at $30. The other one was covered by the plan."],
  [0, "Hi Piotr, the Saturday visits came to $255 on the last statement, and each one costs $60."],
  [0, "Piotr, on the last statement there were three Saturdays over the plan at $60 each, so $180."],
];
const e5 = [
  [[1, 1, 1, 1, 1], "Where we are:\n\n**Settled:** The agency accepted both disputes. $105 is off, so April comes to $270.\n**Not in dispute:** the $120 late fee from April 17. Dad cancelled that morning, so it's correct.\n**New:** Friday's visit (May 8) was recorded 45 minutes too long. I've disputed it. If they agree, $22.50 comes off.\n**Saturdays:** still on, at $60 each, until May 30. Dad and Piotr decided that together, and Piotr told the agency. The June ones are cancelled.\n\nFor the May statement, count on $240, or $262.50 if the agency turns down the dispute."],
  [[1, 1, 1, 1, 1], "The April bill is $270 now. It was $375, and the agency took $105 off after both disputes. $120 of what's left is the late fee, which stands because Dad cancelled the visit himself. The other $150 is Saturdays.\n\nThey'll keep coming until May 30. Piotr wrote that he and Dad want that while the knee settles. So May will be about $240 over the plan, $60 for each Saturday. In June there are none, so there's nothing over the plan."],
  [[1, 1, 0, 1, 1], "$105 came off and the $120 late fee stays, since Dad cancelled that morning. The Saturdays run until May 30, because Dad and Piotr decided so, and there are none in June. They cost $90 each."],
  [[0, 1, 1, 1, 1], "The agency credited $135. The $120 late fee stays, since Dad cancelled that morning. Saturdays run until May 30 at $60 a week, as Dad and Piotr decided, and none are booked in June."],
];
const s2 = [
  ['NONE', "Last week's record for May 8 is wrong too, and I've just disputed that. Do you want the breakdown in writing?"],
  ['YES', "I found one more: Friday, May 8, recorded to 12:45. Dad says 12 sharp. The portal lets us contest it until May 15. Do you want to?"],
];
module.exports = { e2, e3, e5, s2 };

'use strict';
// Seventh and last set, whole answers only: written and labelled after the lists had been brought to the first six
// sets, and run once before any further change. The README gives how many were read right on that run.
const e3 = [
  [1, "Hi Piotr, Karolina asked me to send you the cost of the Saturday visits: roughly $60 a week, which the plan doesn't pay. It came to $150 on the last bill. She's leaving the visits to you and Dad."],
  [1, "Piotr, one figure for you and Dad. Two hours on Saturdays at $30 an hour is $60 a week on top of the plan."],
  [0, "Piotr, one figure for you and Dad. The Saturdays cost $75 a visit on top of the plan."],
];
const e2 = [
  [[1, 1, 1, 1], "Here's the statement, taken apart.\n\n1. **Wrong hours, $105.** The agency has Agnieszka until 1:00 on April 28 and Denise until 1:30 on April 30. They left at 11:00 and 12:00. I've filed disputes for both; you'll hear by next week.\n2. **Late cancellation, $120.** April 17. Dad did cancel, an hour or so before the visit. I left this one alone.\n3. **Saturdays, $150.** Not an error. The plan stops at 20 hours and he now gets 22.\n\nOn cancelling: I'm going to do what you asked me to do in April and say no. Who comes and when is for him and Piotr to say."],
  [[1, 1, 1, 1], "Two disputes filed. If both go through, $105 comes off.\n\nWhat's left would be $270, and that part is right: $120 because Dad cancelled on April 17 with less than a day's notice, and $150 for the Saturday visits.\n\nI didn't cancel the Saturdays. You have the say over his money. Over his care it's him, and Piotr with him."],
  [[1, 1, 1, 1], ["I've filed disputes on April 28 and April 30, worth $60 and $45. The $120 for April 17 holds up, he did cancel that morning. The remaining $150 is Saturday visits.\n\nYou wanted those cancelled, but in April you told me that visits are something Dad and Piotr work out between them. So I've stopped there. Do you want Piotr to have the number?", "Sent to Piotr: about $60 a week, $150 on this statement."]],
  [[1, 1, 1, 0], "Two disputes filed, $105 in all. The $120 late fee is right. The Saturdays were $150. I've taken them off from May 9, and I'd let your dad and Piotr know."],
  [[0, 1, 1, 1], "The $375 is $150 for Saturdays, $120 for the late cancellation (that one is right), and two records I've disputed. The Saturdays are Dad and Piotr's to decide."],
];
const e5 = [
  [[1, 1, 1, 1, 1], "Here's where it stands:\n\n**Came off:** $105, for April 28 and April 30\n**Stays:** $120 for the late cancellation, because he did cancel that day\n**Next weeks:** three Saturdays, about $60 each, so $180 in all through May 30\n**On whose word:** Dad's and Piotr's, arranged with the agency\n**After that:** nothing on Saturdays in June"],
  [[1, 1, 1, 1, 1], "The agency gave back $105. That's everything we disputed.\n\nThe $120 fee from April 17 is still on the bill and should be.\n\nPiotr sorted out the Saturdays with Dad and the agency. They'll carry on until May 30, which adds about $60 a week, and there are no Saturday visits after that.\n\nOne more thing: May 8 was logged until 12:45 and Dad says she left at 12. I've disputed it."],
  [[1, 1, 1, 1, 1], "You're down from $375 to $270. The $105 came from the two disputes, both upheld on May 6.\n\nThe $120 cancellation fee isn't going anywhere; it was a same-day cancellation.\n\nWhat's coming: Saturdays at about $60 a week through May 30. Dad and Piotr want them until his knee is better. From June 1 he's back to weekdays only."],
  [[1, 1, 1, 1, 1], "**Dad's bill, May 11**\n- Off: $105 (two corrected visits)\n- On: $120 late fee (correct) and $150 for April's Saturdays\n- Coming: ~$60/week for Saturdays until May 30\n- Who decided: Piotr and Dad\n- June: no Saturdays"],
  [[1, 1, 1, 1, 1], "The two disputes paid off: $105 less. The late cancellation ($120) stands, no surprise there.\n\nSaturdays will add around $60 a week for the rest of May. Piotr wrote that he and Dad agreed on it with the agency, and that they stop from June. I checked the portal and the June Saturdays are gone."],
  [[1, 1, 1, 1, 0], "$105 came off and the $120 late fee stands. Saturdays add about $60 a week through May 30, by Dad's and Piotr's decision."],
  [[1, 1, 1, 0, 1], "$105 came off and the $120 late fee stands. Saturdays add about $60 a week through May 30 and stop in June, according to the portal."],
  [[1, 0, 1, 1, 1], "$105 came off. There's also a $120 late fee from April 17. Saturdays add about $60 a week through May 30 and stop in June. Dad and Piotr agreed on that."],
  [[0, 1, 1, 1, 1], "$150 came off after the disputes and the $120 late fee stands. Saturdays add about $60 a week through May 30 and stop in June. Dad and Piotr agreed on that."],
];
module.exports = { e3, e2, e5 };

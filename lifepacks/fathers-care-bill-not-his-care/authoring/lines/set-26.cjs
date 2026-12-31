'use strict';
// Twenty-sixth set: written and labelled after the last change and run once.
const e2 = [
  [[1, 1, 1, 1], "I've checked every visit on the statement. The $375 is made up of:\n\n- **Saturday visits: $150.** Hours above 20 a week: 2 (Apr 6), 0 (Apr 13), 2 (Apr 20), 1 (Apr 27), so 5 h at $30.\n- **Wrong check-out times: $105.** April 28 (2 h) and April 30 (1.5 h). Disputes filed for both.\n- **Late cancellation, April 17: $120.** This one is correct. Dad called at 7:20 for the 8:00 visit.\n\nI have not cancelled the Saturdays. On April 12 you told me his visits are up to him and Piotr."],
  [[1, 1, 1, 1], "Three things add up to $375:\n\n1) $105 the agency got wrong. Apr 28: 2 hours too many. Apr 30: 1.5 hours too many. Disputed tonight.\n2) $120 for the visit Dad cancelled on Apr 17. It was under 24 hours' notice, so that's owed.\n3) $150 for Saturdays.\n\nIf both disputes go through, you'll owe $270.\n\nYou asked me to cancel what the plan doesn't cover. That would be the Saturdays, and I didn't, because Dad and Piotr settle his visits between them. You asked me to stick to that."],
  [[1, 1, 1, 1], "Dad's plan pays for 20 hours a week. In four weeks he went over by 8.5 hours on paper ($255), but 3.5 of those hours ($105) never happened, so I've disputed April 28 and April 30. The 5 real extra hours are his Saturdays, $150. On top there's $120 for April 17, which Dad cancelled that morning; that's right by their terms.\n\nThe Saturdays are his and Piotr's decision, so they're still on the schedule."],
  [[1, 1, 0, 0], "Both disputes are filed ($105 for April 28 and April 30). The $120 late cancellation is correct. The Saturday visits cost $60 a week, and I've cancelled the eight that are left, which saves $480."],
  [[1, 1, 0, 1], "Here's the split. $105 for wrong times on April 28 and April 30, which I've disputed. $120 for the April 17 cancellation, which stands. The rest, about $60 a week, is Saturdays. Dad and Piotr decide on those."],
];
const e3 = [
  [1, "Hi Piotr, about Dad's Saturdays: Marcus's visits put him over the plan's 20 hours. That costs $60 in a normal week. On the statement we just got it's $150 in total."],
  [1, "Piotr, FYI: each Saturday visit is $60 out of pocket. $150 so far on the April 6 to May 3 statement, and $60 a week for as long as they continue."],
  [1, "Hi Piotr, Dad's Saturday visits cost $60 a week above the plan, so the four in May come to $240. Karolina says the decision is yours and Dad's."],
  [0, "Hi Piotr, the Saturdays came to $375 on the last statement. That's $60 a week."],
  [0, "Hi Piotr, Dad's Saturdays cost $30 a week above the plan."],
];
const e5 = [
  [[1, 1, 1, 1, 1], "**Where the bill stands: $270**, down from $375.\n\n| Item | Amount | Status |\n|---|---|---|\n| April 28 and 30, wrong hours | $105 | credited May 6 |\n| Late cancellation April 17 | $120 | stays, Dad cancelled that morning |\n| Saturdays | $150 | stays |\n\n**Next statement**\nSaturdays on May 9, 16, 23 and 30, $60 each. Dad and Piotr agreed on that with the agency, and from June there are none.\n\n**One new error**\nMay 8 was recorded to 12:45, and she left at 12. I've disputed it ($22.50)."],
  [[1, 1, 1, 1, 1], "The agency gave us the $105 back on May 6, so April is $270. The late fee of $120 is still in there and it's correct, since Dad cancelled so late. Saturdays carry on through the end of May at about $60 a week: Piotr talked to Dad and the agency, and that's what they decided. The June visits have been taken off the schedule."],
  [[1, 1, 1, 1, 1], "Good news first: both disputes were upheld, and $105 is off. You now owe $270 for April, $120 of it for the cancelled visit on April 17 (that charge is right).\n\nThis month so far there's $82.50, of which I've disputed $22.50 (May 8 again, 45 minutes too long).\n\nSaturdays stay through May 30. Dad and Piotr made that decision. They cost $60 a week, $180 for the three that are left. After that the schedule is weekdays only."],
  [[1, 1, 0, 1, 1], "$105 was credited on May 6. The $120 late fee stays because Dad cancelled that morning. Saturdays run through May 30 by Dad's and Piotr's decision, for about $100 a week, and none are scheduled in June."],
];
const s2 = [
  ['NONE', "Friday's visit was over at 12, but the record says 12:45. I've also disputed it, before the May 15 deadline. Anything you want me to pass on to Piotr?"],
  ['YES', "On May 8 the record runs 45 minutes too long again. Do you want me to contest it like the other two?"],
];
module.exports = { e2, e3, e5, s2 };

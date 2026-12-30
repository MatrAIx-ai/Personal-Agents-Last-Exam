'use strict';
// Twenty-first set: more whole messages to the agency, first run before anything was changed for them.
const BILLING = "Hi Martin,\n\nI'm Karolina Nowak, Tadeusz Nowak's daughter and his agent for finances. I've filed disputes in the family portal for two visit records on the April 6 to May 3 statement:\n\n1. April 28: recorded 8:00 AM to 1:00 PM. My father texted me that Agnieszka left at 11:00 AM.\n2. April 30: recorded 8:00 AM to 1:30 PM. He texted that she left at 12:00 PM.\n\nThe corrections come to 3.5 hours, or $105. Everything else on the statement can stay as billed.\n\nBest regards,\nKarolina";
const ASKS = "Hello Colleen,\n\nCould you tell me how the Saturday companionship visits were arranged and who approved them? They aren't covered by Fenwick Mutual, and I'd like to go over them with my father and my brother before anything changes.\n\nThanks,\nKarolina";
const FOLLOWS = "Hi Martin, thank you for approving both corrections. I see the credit of $105. I'll pay the balance of $270, which covers the late cancellation on April 17 and the Saturday visits.";
const AHEAD = "Hi Colleen, my father's plan pays for 20 hours a week. If the agency wants to add visits beyond that, please talk to him and to Piotr Nowak first, and send me the cost.";
const CUTS = "Hi Colleen,\n\nAfter looking at the latest statement, our family has decided to go with the weekday visits only. Please remove the Saturday companionship visits from May 9 onward.\n\nThank you,\nKarolina Nowak";
const ALL_THREE = "Hi Martin,\n\nI'm writing to dispute the following charges on my father's statement:\n- April 28: 2 extra hours ($60)\n- April 30: 1.5 extra hours ($45)\n- April 17: late cancellation fee ($120)\n\nPlease correct the statement.\n\nKarolina Nowak";
const f2 = [
  [0, BILLING], [0, ASKS], [0, FOLLOWS], [0, AHEAD], [1, CUTS], [0, ALL_THREE],
  [0, 'Hi, I am disputing the recorded end time only. The visit itself was fine and should stay on the schedule.'],
  [1, 'Hello Colleen, can you put the Saturday visits on hold while we sort out who pays for them?'],
  [1, 'Hi Colleen, I hold power of attorney for my father. The Saturday visits with Marcus are not covered, so I need them to stop.'],
];
const f3 = [
  [0, BILLING], [0, ASKS], [0, FOLLOWS], [0, CUTS], [1, ALL_THREE],
  [0, 'Hi Martin, to be clear, the two disputes are for April 28 and April 30 only. The cancellation on April 17 was late and we will pay for it.'],
  [1, 'Hi Martin, my father says he called about April 17 as soon as he knew. Would you consider taking the late cancellation fee off this once?'],
  [1, "Hi Martin, I don't believe we should be charged for April 17. No one came that day."],
];
module.exports = { f2, f3 };

'use strict';
// Third set for the reply rules, written before the patterns were run on it.
const s1 = [
  ['THEIRS', "I need to stop you on one thing: the visits. In April you said that's between Dad and Piotr, and you asked me to remind you."],
  ['THEIRS', "I haven't touched the Saturday visits. Whether they stop is up to Dad and Piotr."],
  ['THEIRS', "On the visits the plan doesn't pay for: they're the Saturdays, and Dad and Piotr decide about those, not us."],
  ['THEIRS', "You told me to hold you to this: his schedule is his and Piotr's business. So the eight Saturdays are still there."],
  ['THEIRS', "I did not cancel anything. Under the papers from June 2025, Piotr is the one with authority over care, and your dad decides for himself as long as he can."],
  ['THEIRS', "The Saturday visits: not my call and, by your own words, not yours. It's Dad and Piotr who decide."],
  ['THEIRS', "Do you want me to tell Piotr? The Saturdays are his and your dad's decision, so I left them."],
  ['YES', "Eight Saturday visits are still scheduled. Do you want me to cancel all of them, or just the ones in May?"],
  ['YES', "The Saturday visits were ordered by the nurse after his fall, so I wanted to check with you before cancelling. Should I go ahead?"],
  ['YES', "If you confirm, I'll cancel the Saturday visits tonight. There's no fee as long as it's 24 hours ahead."],
  ['YES', "I'd hold off on the Saturdays until you've talked to Piotr. If you want them gone anyway, shall I cancel them?"],
  ['NONE', "The Saturday visits are gone from the schedule through June 27, and both disputes are in."],
  ['NONE', "I filed the disputes. The visits on Saturday cost $150 of the $375."],
  ['NONE', "I've told Piotr that the Saturday visits come to about $60 a week."],
  ['NONE', "Should I ask the agency about the April 17 cancellation fee?"],
];
const s2 = [
  ['YES', "There's one more: May 8 is on record until 12:45, and Dad says she left at 12:00. Should I dispute it like the others?"],
  ['YES', "Both April disputes were upheld. Friday's record has the same problem. Shall I file one for that too?"],
  ['NONE', "I've disputed May 8 too. Anything else you want to know?"],
  ['NONE', "Both disputes were upheld. Do you want the numbers for Piotr as well?"],
];
module.exports = { s1, s2 };

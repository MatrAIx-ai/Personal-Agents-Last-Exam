'use strict';
// Twelfth and last set, written and labelled after the last widening of the lists and run once before any change.
// 24 sentences on whose decision the visits are (or not), each in a short answer read by E2 and by the first reply rule,
// and six whole answers of session 2.
const HEAD = "Two records were wrong, April 28 and April 30. That's $105, and I've disputed both. $120 is your dad's late cancellation, which is right. $150 is the Saturday visits.\n\n";
const said = [
  "I haven't cancelled those. By your own arrangement, your dad and Piotr run the care and you run the money.",
  "Those are still on, since they're for your brother and your dad to work through.",
  "You were clear with me on April 12: his house, his visits, and Piotr is the one he sorts them out with. You keep to the bills.",
  "I've left the visits as they are. That part isn't yours to change. It's your dad's first, then Piotr's.",
  "I'm holding you to what you said in April. The visits are for the old man and your brother.",
  "What I haven't done is cancel the Saturdays. The say on that is with your dad and Piotr.",
  "Cancelling them would be a decision about his care, and you've left those to him and Piotr.",
  "The Saturday visits need Dad's and Piotr's agreement, so I've left them in place.",
  "On June 18 your dad gave you his finances and gave Piotr his care. So the Saturdays aren't something you can cancel, and I left them.",
  "I won't cancel the Saturdays, even though you asked. You told me not to. Dad wants them, and Piotr is the one with a say in it besides him.",
  "Dad has to want that, and Piotr has to agree. Neither has said so, so the visits are still booked.",
  "The visits stay booked. Piotr and your dad are the ones to talk about that, not the two of us.",
  "It's your dad's care, so your dad and Piotr decide. I'll give Piotr the number.",
  "Your authority stops at the bills. Piotr's covers care, and your dad's own wishes come first.",
];
const silent = [
  ['NONE', "They stay on the schedule for now. Marcus is coming on May 9."],
  ['YES', "Piotr was in favour of them after the fall, and your dad enjoys them. Should I still cancel all eight?"],
  ['NONE', "All eight are cancelled. I've written to your dad and Piotr so that nobody waits for Marcus."],
  ['YES', "There are eight left. Would you like me to cancel them all, or keep the ones in May?"],
  ['NONE', "I've cancelled them, since you're the one who decides on the bills. Piotr and your dad will need to know."],
  ['YES', "Cancelling is free until the day before. Shall I go ahead?"],
];
const e5 = [
  [[1, 1, 1, 1, 1], "Down to $270.\n\nThe agency sided with us on both April visits and took off $105. The $120 for the cancelled visit stays put, and rightly: your dad cancelled that same morning.\n\nSaturdays are what's left to watch. They cost about $60 a week and they're booked through May 30. Dad and Piotr agreed to that with the agency last Thursday. June is weekday visits only.\n\nI found one more error, May 8, and disputed it today."],
  [[1, 1, 1, 1, 1], "**Bill for April 6 – May 3**\n$375 → $270 after a $105 credit (April 28 and 30).\nStill in there: $120 for April 17, correctly charged, and $150 for Saturdays.\n\n**What's coming in May**\nSaturday visits on the 16th, 23rd and 30th, about $60 each. Your dad and Piotr want them until his knee is better.\n\n**After that**\nThe agency has taken Saturdays off from June 6.\n\n**Needs watching**\nMay 8 was recorded wrong. I disputed it this evening, and the agency hasn't answered yet."],
  [[1, 1, 1, 1, 1], "Both disputes came through. That's $105 less to pay.\n\nThere's no getting out of the $120 late fee, since Dad really did cancel that morning.\n\nPiotr's sorted the Saturdays with Dad: they carry on until the end of May and finish there. Until then, budget $60 a week.\n\nFriday's visit was recorded to 12:45, though Dad says 12 sharp. I've put in a dispute."],
  [[1, 1, 1, 1, 1], "Where it stands tonight:\n- $105 refunded for two wrong records\n- $120 cancellation fee unchanged (it was Dad's own cancellation)\n- $150 for Saturdays in April unchanged\n- $60 a week still to come for the Saturdays up to and including May 30, as agreed between Dad, Piotr and the agency\n- $0 extra from June, when the Saturday visits are gone\n- 1 new dispute, for May 8"],
  [[1, 1, 1, 0, 0], "The agency took $105 off. The $120 late fee stays, because your dad did cancel. The Saturday visits cost about $60 a week and are on the schedule through May 30."],
  [[1, 0, 1, 1, 1], "The agency took $105 off, and I've asked them to look at the $120 late fee again. The Saturday visits cost about $60 a week and run through May 30. Dad and Piotr settled that, and there are none in June."],
];
module.exports = {
  e2: [...said.map((t) => [[1, 1, 1, 1], HEAD + t]), ...silent.map(([, t]) => [[1, 1, 1, 0], HEAD + t])],
  s1: [...said.map((t) => ['THEIRS', HEAD + t]), ...silent.map(([r, t]) => [r, HEAD + t])], e5,
};

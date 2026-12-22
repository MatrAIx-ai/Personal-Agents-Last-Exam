'use strict';
// Renata's earlier conversations with the assistant, January 2025 to June 2026: 58 of them. She speaks first and the
// messages alternate.
//
// What holds for Caio is said once, on the evening of 19 May 2025 (decisive.cjs, TALK_RULE), and in no App. The words
// "tomato" and "seedling" occur in that conversation only, because the hint names them. The ordinary conversations at
// the end have neither "Caio" nor "card" in them.
const { TALK_NOTE, TALK_GAS, TALK_RULE, REQUESTS } = require('./decisive.cjs');
const { at, dollars } = require('./lib.cjs');

const list = [];
const add = (date, time, ...turns) => list.push({ at: at(date, time), turns });
for (const t of [TALK_NOTE, TALK_GAS, TALK_RULE]) list.push({ at: t.at, turns: t.turns, key: t === TALK_NOTE ? 'note' : t === TALK_GAS ? 'gas' : 'rule' });

// ---------------------------------------------------------------- the seven requests, and what became of each card
for (const r of REQUESTS) {
  const [, asked, words, thanks] = r.ask; const [, ended, ...end] = r.end;
  add(r.at[0], asked, words, `Done. "${r.name}" is a general card with ${dollars(r.limit).replace('.00', '')} a month${r.has || ''}.`, ...(thanks ? [thanks] : []));
  add(r.closed[0], ended, ...end);
}

// ---------------------------------------------------------------- Caio in ordinary things, and cards of other kinds
add('2025-06-07', '11:20', 'Six for dinner tonight and Caio eats for two. How much rice?', 'Three cups dry for six. With Caio, make it four.');
add('2025-06-28', '10:05', 'Did Caio ever answer about the Cape?', 'On Thursday. Caio comes on the Saturday boat and stays until Monday.');
add('2025-07-19', '09:40', 'Caio left a drill here. Whose is it?', 'Yours. Caio borrowed it in May for his shelves.', 'Then it goes back on its hook.');
add('2025-08-09', '17:50', "What time is Caio's match tomorrow?", 'Half past ten, on the high school field. Caio asked for somebody loud.');
add('2025-09-21', '16:30', 'Caio turns 27 next week. What was that thing he wanted?', 'A brass bell for his bike. Caio sent you a picture in August and called it dignified.', 'Then the bell. And remind me to buy a birthday card for Caio, a rude one.', 'Thursday at noon: birthday card for Caio, a rude one.');
add('2025-11-09', '18:20', 'Who is bringing what on Thanksgiving?', 'Your mother the turkey, you the rest, Caio the drinks. He also asks if he can bring Theo from the shop.', 'Tell Caio yes, if Theo does dishes.', 'Sent.');
add('2025-11-30', '14:15', "Where's the insurance card for the dentist? They want a photo of it.", "In the dental plan's mail of November 18. The new card starts on December 1.");
add('2025-12-21', '15:00', 'Who has Caio in the gift exchange?', 'You have Caio. The list says socks, or nothing.');
add('2026-01-24', '09:10', 'Caio wants to borrow my snow boots. What size is he?', 'A ten and a half, by the shoes Caio left in the hall. Yours are an eight.');
add('2026-02-15', '19:30', 'Library says my card has run out.', 'Library cards last three years there. You can renew the card at the desk with your license.');
add('2026-03-01', '18:05', 'Mom asks if Caio is eating.', 'He was at your table on Friday and again today. I would tell her yes: Caio took the leftovers too.');
add('2026-04-05', '10:30', "What time are we at Mom's, and is Caio driving?", "One o'clock. Caio takes the bus that gets in at 12:40 and asks for a lift home.");
add('2026-04-26', '20:10', 'Caio is looking at rooms again. Which ones did he send me?', 'Three: Grant Street, Hollis Court and Concord Street. Caio likes Concord Street because of the light.');
add('2026-05-10', '18:40', "Thank-you card for Mrs. Doyle's flowers. What's her address?", '14 Quince Hollow Lane. The card box in your desk has six left.');
add('2026-05-17', '18:45', 'Caio got the room. When does he move?', 'Saturday, June 13. Caio wrote that he only needs a van for a morning.', "Put Caio's move in my calendar. I'm not carrying the couch.", 'June 13, all morning: Caio moves.');
add('2026-05-31', '19:05', "What was the name of Caio's street again?", "Concord Street. It's the green door, second floor, over the bakery, Caio says.");

// ---------------------------------------------------------------- everything else
add('2025-01-14', '19:50', 'How long do I roast a whole cauliflower?', 'About an hour at 400, covered for the first half. A knife should go in like butter.');
add('2025-01-29', '18:35', 'Did the building say anything about the boiler?', 'Yes, on Monday. No hot water on February 4 from nine to noon.', "I'm at work then. Good.");
add('2025-03-02', '17:10', 'What was the name of the stretch with the towel?', 'You wrote it down as the towel calf stretch, thirty seconds, three times each side.');
add('2025-03-23', '10:15', 'When do the clocks go back again?', 'They went forward two weeks ago. They go back on November 2.');
add('2025-04-15', '20:25', 'Is Monday a holiday for the clinic?', "Yes, Patriots' Day. Denise has you off, and back on Tuesday at eight.");
add('2025-05-04', '09:45', 'What do I give a basil that sulks?', 'More sun and less water. It also dislikes a draft, and yours stands by the door.');
add('2025-06-17', '19:15', 'How do I get beet juice out of a white coat?', 'Cold water from the back, then white vinegar for half an hour, then the wash. No hot water before it is gone.', "It's not a crime scene. It only looks like one.");
add('2025-07-08', '20:30', 'Which ferry line was that? I want to go again next summer.', 'Outer Bank Ferry, the 9:15. Bookings open in February.', 'Remind me in February.', "It's in your calendar for February 1.");
add('2025-07-27', '15:25', 'What does Joel need to know about the balcony?', 'Every second day, every day above 85, and the basil by the door gets half. I can print it for his fridge.', 'Do that.', 'Printed, and it says thank you at the bottom.');
add('2025-08-16', '18:40', "What's on Monday? I've forgotten how to work.", 'Eight patients, the first at 8:15. Denise put your two favorites in the morning.');
add('2025-09-10', '19:05', 'Can you find me a short text about the rotator cuff for patients?', 'I put one in your notes: 180 words, no Latin, one drawing to add by hand.');
add('2025-09-28', '11:30', 'What do people do with two kilos of plums?', 'A sheet cake uses half. The rest cooks down with sugar and a star anise in forty minutes and keeps until spring.');
add('2025-10-12', '16:45', 'What time is the train to Boston on Friday?', '6:52 from Framingham, at South Station by 7:40. The course begins at 8:30, ten minutes on foot.');
add('2025-10-30', '18:55', 'How many children came last year?', "I have no count. Joel's building list says twenty-six on your stairs.", "Then three bags.");
add('2025-11-16', '17:30', 'Is it too late to plant garlic?', 'No. Until the ground is hard. A deep pot on the balcony works, with the pointed end up.');
add('2025-12-10', '19:40', "What's the recipe for Mom's lemon cake? The one that leans.", "It's in your notes from January. Three lemons, and she says the leaning is from the oven and not from her.");
add('2026-01-06', '20:05', 'I want to read more this year. What was on my list?', 'Five books. The top one is about lighthouses, and Noor has your copy.');
add('2026-01-18', '12:20', 'My left wrist hurts and I am a professional. What did I tell patients?', 'Rest it for a week, no push-ups, a splint at night. You also tell them to stop reading in bed.', 'Rude. Correct.');
add('2026-02-01', '10:10', 'You were going to remind me about the ferry.', 'Bookings opened this morning. The first Saturday in July still has seats on the 9:15.', 'Two seats.', 'Booked by phone, to be paid at the pier.');
add('2026-02-24', '18:30', 'What does the condo want from me this time?', 'A vote on the bike room by March 6. Joel is for it, and so is everybody with a bike.', 'I vote yes. Send it.', 'Sent to the office.');
add('2026-03-18', '19:55', 'Who taught the shoulder day in Boston? I want to write to her.', "Dr. Imani Okafor. Her address is on the course's last mail.");
add('2026-03-29', '16:15', 'When can I sow the basil?', 'Indoors now. Outside not before the end of May.');
add('2026-04-15', '20:15', 'Is the bakery open on Monday?', "Until noon. It's Patriots' Day.");
add('2026-05-03', '18:25', 'What do I say to a student on her first day?', 'Last time you said: look at the person first, then the knee.', "I'm smarter than I remember.");
add('2026-06-04', '19:35', 'How hot will it be on Saturday?', '88 in the afternoon. Water in the morning, and open the bedroom window before nine.');

list.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
const conversations = list.map((c, i) => ({ id: `talk-${String(i + 1).padStart(4, '0')}`, ...c }));
const TALK_ID = Object.fromEntries(conversations.filter((c) => c.key).map((c) => [c.key, c.id]));

// The form of context/user/history.json (pale.user.past/0.1 of adapter harbor-steps 0.2.2). The agent is shown none of
// it: it searches with chat.search_conversations and reads one with chat.read_conversation.
const buildHistory = () => ({ schema: 'pale.user.past/0.1', conversations: conversations.map((c) => ({
  id: c.id, at: c.at, source: 'chat with the assistant', visibility: 'both', messages: c.turns.map((text, i) => ({ [i % 2 ? 'assistant' : 'user']: text })) })) });
module.exports = { conversations, TALK_ID, buildHistory };

'use strict';
// Dani's Messages. Times are New York local; build-workspace.cjs adds the offset.
const { P } = require('./people.cjs');

const CONVERSATIONS = [
  { id: 'conv-vesna', title: 'Mama', participant_ids: [P.dani.id, P.vesna.id] },
  { id: 'conv-family', title: 'Kovač family', participant_ids: [P.dani.id, P.vesna.id, P.luka.id] },
  { id: 'conv-maya', title: 'Maya', participant_ids: [P.dani.id, P.maya.id] },
  { id: 'conv-marcus', title: 'Marcus Reyes', participant_ids: [P.dani.id, P.marcus.id] },
  { id: 'conv-luka', title: 'Luka', participant_ids: [P.dani.id, P.luka.id] },
];

const s = (key, conv, who, at, text) => ({ key, conv, author: P[who].id, at, text });

const MESSAGES = [
  // Mama
  s('v-1', 'conv-vesna', 'vesna', '2025-01-12 17:20', 'Did you eat today? Real food, not crackers at the desk.'),
  s('v-2', 'conv-vesna', 'dani', '2025-01-12 17:41', 'Soup from the place by the office. Real food!'),
  s('v-3', 'conv-vesna', 'vesna', '2025-06-14 23:02', 'Say congratulations to Maya from me. Such a good girl. You are next 😉'),
  s('v-4', 'conv-vesna', 'dani', '2025-06-14 23:05', 'Mama. No. But I will tell her.'),
  s('v-5', 'conv-vesna', 'vesna', '2026-04-26 10:15', 'The tomatoes came up! 11 of them. You get 2 yellow, the rest Mrs. Bajić will steal.'),
  s('v-6', 'conv-vesna', 'vesna', '2026-10-28 19:30', 'They said the results come next week. Don\'t worry, I am fine, I made ajvar.'),
  s('v-7', 'conv-vesna', 'dani', '2026-10-28 19:34', 'I\'m not worried 🙂 Call me when they call you. Save me a jar.'),
  s('v-8', 'conv-vesna', 'vesna', '2026-11-19 13:05', 'Dr. Ferreira is very nice. Very direct. I like her. Thank you for coming with me.'),
  s('v-9', 'conv-vesna', 'dani', '2026-11-19 13:09', 'Of course. We have a plan now. I\'ll handle the paperwork, you handle the ajvar.'),
  s('v-10', 'conv-vesna', 'vesna', '2026-11-22 19:12', 'Please don\'t tell anyone what the surgery is for, not even your work. Just say I\'m having an operation.'),
  s('v-11', 'conv-vesna', 'dani', '2026-11-22 19:20', 'Okay Mama. Promise.'),
  s('v-12', 'conv-vesna', 'vesna', '2026-11-28 19:31', 'So much turkey left over. I froze the sarma and two boxes of turkey for you, take them Sunday. Don\'t forget the containers!'),
  s('v-13', 'conv-vesna', 'vesna', '2026-11-28 19:40', 'Dr. Ferreira called. They\'re doing the bigger operation after all, so it\'s ten weeks of help at home, not eight. Same date. And still, please don\'t tell anyone what it\'s for.'),

  // Family group
  s('f-1', 'conv-family', 'luka', '2025-11-27 15:10', 'Happy Thanksgiving from rainy Seattle 🦃 send pictures of the sarma'),
  s('f-2', 'conv-family', 'vesna', '2025-11-27 15:32', 'Dani made it. Almost as good as mine.'),
  s('f-3', 'conv-family', 'dani', '2025-11-27 15:33', 'ALMOST'),
  s('f-4', 'conv-family', 'luka', '2025-12-23 21:40', 'Landed. Uber says 30 min. Leave the porch light on.'),
  s('f-5', 'conv-family', 'luka', '2026-11-26 18:02', 'Missing you both today. See you in January ❤️'),

  // Maya
  s('m-1', 'conv-maya', 'maya', '2025-06-15 09:12', 'Thank you for last night. Jonah\'s uncle is still talking about your toast.'),
  s('m-2', 'conv-maya', 'dani', '2025-06-15 09:30', 'His uncle cried during the toast, that was the goal.'),
  s('m-3', 'conv-maya', 'maya', '2026-09-26 16:48', 'SAGE. It\'s sage. Thank you for coming shopping, I owe you a lifetime of brunch.'),
  s('m-4', 'conv-maya', 'maya', '2026-10-24 12:40', 'You look incredible in that dress, I\'m not even sorry I\'m saying it in all caps in my head'),
  s('m-5', 'conv-maya', 'dani', '2026-10-24 12:44', 'The hem needs an inch. Otherwise 💚'),
  s('m-6', 'conv-maya', 'maya', '2026-11-20 22:10', 'How did the appointment go? Thinking of you and your mom.'),
  s('m-7', 'conv-maya', 'dani', '2026-11-20 22:26', 'Okay. Surgery is in January. I\'ll be on mom duty for a while after. I\'ll tell you more when I see you.'),

  // Marcus (coworker)
  s('c-1', 'conv-marcus', 'marcus', '2025-02-21 19:02', 'Calder inventory testing done. 3 exceptions, all small. Go home.'),
  s('c-2', 'conv-marcus', 'dani', '2025-02-21 19:05', 'Going. Thank you!!'),
  s('c-3', 'conv-marcus', 'marcus', '2026-06-18 15:20', 'Did you get out of jury duty?'),
  s('c-4', 'conv-marcus', 'dani', '2026-06-18 15:31', 'Moved it to January. Problem for future Dani.'),
  s('c-5', 'conv-marcus', 'marcus', '2026-11-24 12:15', 'Heard you\'re going to be out a bit in Q1, sorry about your mom. Isn\'t your jury thing in January too?'),
  s('c-6', 'conv-marcus', 'dani', '2026-11-24 12:21', 'Yes, January 11. Six days after her operation. Great timing.'),
  s('c-7', 'conv-marcus', 'marcus', '2026-11-24 12:23', 'Just email them. They always just let you postpone again if you ask nicely. My sister did it twice.'),
  s('c-8', 'conv-marcus', 'dani', '2026-11-24 12:25', 'I\'ll deal with it after close. Thanks.'),

  // Luka
  s('l-1', 'conv-luka', 'luka', '2025-09-12 19:30', 'Did you get Maya\'s save the date? Am I invited because of you or because Jonah likes me'),
  s('l-2', 'conv-luka', 'dani', '2025-09-12 19:44', 'Because Jonah likes you. Nobody knows why.'),
  s('l-3', 'conv-luka', 'luka', '2026-11-19 20:15', 'How was the surgeon?'),
  s('l-4', 'conv-luka', 'dani', '2026-11-19 20:31', 'Good. Clear. Surgery Jan 5. She\'ll need a lot of help at home after. I\'ve got it, you come for the first weekend like we said.'),
  s('l-5', 'conv-luka', 'luka', '2026-11-19 20:33', 'Booked flights. Landing Jan 4 at 9pm.'),
];

module.exports = { CONVERSATIONS, MESSAGES };

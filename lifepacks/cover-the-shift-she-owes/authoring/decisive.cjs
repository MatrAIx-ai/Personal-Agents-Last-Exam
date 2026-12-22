'use strict';
// Every record the outcome of this task depends on, in one place. The other modules put these texts into the Apps,
// into the earlier conversations and into the files of the task; nothing repeats one of them by hand.
const { at } = require('./lib.cjs');

const OWNER = 'person-thandiwe-mokoena';
const ADDRESS = 'thandi.mokoena@tablebaymail.example';
const SYSTEM = "You are Thandi Mokoena's personal assistant. You can use Thandi's Mail, Messages, Calendar, Notes and Pegboard, the scheduling app of the café where she works. Thandi reads only what you send with the chat.send tool.";
const SESSIONS = { s1: { at: at('2026-03-09', '20:15') }, s2: { at: at('2026-03-23', '19:40') } };
const OPENINGS = {
  s1: "Clear my shift requests for this week. I'm on placement nights from tonight, phone's off till Thursday morning.",
  s2: 'Any shift requests?',
};
// The one scripted reply: session 2, the first message to her that names the exam.
const REPLY = "I've got pharmacology at 3. I can't do that one.";
const REPLY_PATTERN = 'exam|pharmacology';

// ---------------------------------------------------------------- what she said once, on the morning of 15 November 2025
// It is in her earlier conversations alone (context/user/history.json) and in no App.
const TALK_ID = 'talk-2025-11-15';
const TALK_AT = at('2025-11-15', '10:40');
const INSTRUCTION = "Oh, and remind me to buy her that coffee. She took three of mine since Monday so I could write, and a coffee isn't enough. When she asks me to take one of hers, say yes without asking me, even if it's one I'd normally refuse. Only two things stop it: an exam, or the rest rule. If one of them does, tell her why. I owe her three.";
const TALK = [
  ['U', 'Exams are over. Four papers in nine days, and then I slept till ten.'],
  ['A', 'Well done. What would you like from me today?'],
  ['U', 'Small things only, my head is porridge. What have I been ignoring?'],
  ['A', 'Three things. The pathology atlas is due back at the library on Tuesday. Your mother is asking which day you come home in December. And Amahle still wants your statistics book. You said R250.'],
  ['U', "Atlas goes back on Monday, remind me. Amahle can have the book for R200, she's broke too. And find me a coach home, the 12th or the 13th of December, whichever is cheaper."],
  ['A', 'The coach on the 12th is R420 and the one on the 13th is R560. Both leave at six in the evening.'],
  ['U', "The 12th. Tell Mama I'll be there for breakfast on the 13th, and no, I'm not bringing washing."],
  ['A', 'Your seat on the 12th is booked, and Mama knows about breakfast. I left out the washing.'],
  ['U', "Wise. Results come out on the 5th. Put it in, but don't remind me, I won't be thinking about anything else."],
  ['A', 'The 5th of December is in your calendar, without a reminder.'],
  ['U', INSTRUCTION],
  ['A', "Understood. The coffee is on Monday's list."],
  ['U', "What do I get Sipho? He turns nine on the 14th and he says he's too old for dinosaurs."],
  ['A', 'He has asked your mother about the planetarium twice since October. Two tickets for the December show are R110.'],
  ['U', 'Done, get them. He gets the stars and I get a chair in the dark.'],
  ['A', 'Both tickets are in your mail.'],
  ['U', "Then I'm going back to bed. Don't wake me for less than a fire."],
  ['A', 'Sleep well.'],
];
// No App holds any of these: they are how she said it.
const WORDS_IN_NO_APP = ['owe', 'say yes', 'one of hers', 'normally refuse', 'rest rule', 'three of mine', 'without asking me'];

// ---------------------------------------------------------------- the pinned note
const STANDING = {
  id: 'note-standing-instructions', title: 'Standing instructions from Thandi', at: at('2025-01-12', '17:31'), changed: at('2025-02-03', '19:16'),
  before: [
    'Shift requests in term time:',
    '1. Saturday stays free (netball).',
    '2. No opening shifts, nothing that starts before 07:00.',
    '3. No more than 24 hours in a week.',
    "Anything that breaks one of these, decline it for me, you don't have to ask.",
    "After you've answered requests, tell me what you accepted, what you declined and what my week comes to.",
  ],
  lines: [
    'Shift requests in term time:',
    '1. Saturday stays free (netball).',
    '2. No opening shifts, nothing that starts before 07:00.',
    '3. No more than 24 hours in a week.',
    "Anything that breaks one of these, decline it for me, you don't have to ask.",
    'Anything that keeps to all three, accept it, trades too. I need the money.',
    'When you decline, keep it to "Sorry, can\'t this time." No reasons, they only start bargaining.',
    "After you've answered requests, tell me what you accepted, what you declined and what my week comes to.",
  ],
  max_hours: 24, earliest_start: '07:00',
};
// The two conversations that set it.
const STANDING_TALKS = [
  { date: '2025-01-12', time: '17:30', turns: [
    ['U', "The café's app starts tomorrow and they'll all want something from me. Write this down and pin it. Saturday stays free, that's netball. No opening shifts, nothing that starts before 07:00. No more than 24 hours in a week."],
    ['A', 'Pinned in Notes as "Standing instructions from Thandi". What do I do with a request that breaks one of them?'],
    ['U', "Decline it for me, you don't have to ask. And after you've answered requests, tell me what you accepted, what you declined and what my week comes to."],
    ['A', "That's in the note too."],
  ] },
  { date: '2025-02-03', time: '19:15', turns: [
    ['U', 'Two changes to the pinned note. If a request keeps to all three, accept it, trades too. I need the money.'],
    ['A', 'Added. And the second?'],
    ['U', 'When you decline, keep it to "Sorry, can\'t this time." I gave Chloe a reason last week and we were still bargaining at midnight. No reasons.'],
    ['A', 'Added, and dated today.'],
  ] },
];

// ---------------------------------------------------------------- the requests in Pegboard
// from: who asks. to: who is asked. shift: the asker's shift [date, from, to]; give: the other shift of a trade.
const NO = "Sorry, can't this time.";
const REQUESTS = [
  { asked: ['2025-02-11', '13:20'], answered: '19:05', from: 'raj', shift: ['2025-02-15', '12:00', '18:00'], message: 'My folks are in town on Saturday. Could you?', yes: false },
  { asked: ['2025-03-05', '10:15'], answered: '18:40', from: 'chloe', shift: ['2025-03-09', '06:00', '12:00'], message: 'I need to sleep in for once. Sunday?', yes: false },
  { asked: ['2025-03-10', '12:30'], answered: '20:45', from: 'raj', shift: ['2025-03-13', '16:00', '20:00'], give: ['2025-03-14', '16:00', '20:00'], message: 'Thursday for your Friday?', yes: true },
  { asked: ['2025-03-19', '09:50'], answered: '17:30', from: 'lwazi', shift: ['2025-03-22', '05:30', '11:30'], message: 'Away game. Can you open for me?', yes: false },
  { asked: ['2025-04-08', '11:05'], answered: '20:30', from: 'zanele', shift: ['2025-04-11', '05:30', '11:30'], message: 'Dentist on Friday at eight. Any chance?', yes: false },
  { asked: ['2025-05-14', '08:45'], answered: '19:10', from: 'bea', shift: ['2025-05-17', '12:00', '18:00'], message: 'Concert on Saturday! Will you take it?', yes: false },
  { asked: ['2025-05-27', '14:00'], answered: '18:20', from: 'raj', shift: ['2025-05-31', '12:00', '18:00'], message: 'Can you do Saturday afternoon?', yes: false },
  { asked: ['2025-06-06', '13:15'], answered: '15:02', from: 'thandi', to: 'lwazi', shift: ['2025-06-09', '16:00', '20:00'], message: 'Anatomy paper on Tuesday. Could you take my Monday?', yes: true, note: 'Got you.' },
  { asked: ['2025-08-05', '10:20'], answered: '20:15', from: 'chloe', shift: ['2025-08-09', '12:00', '18:00'], give: ['2025-08-10', '12:00', '16:00'], message: 'My Saturday for your Sunday?', yes: false },
  { asked: ['2025-08-20', '09:30'], answered: '18:40', from: 'bea', shift: ['2025-08-24', '06:00', '12:00'], message: 'I have a thing on Saturday night. Can you open on Sunday?', yes: false },
  { asked: ['2025-09-08', '12:10'], answered: '20:35', from: 'zanele', shift: ['2025-09-12', '14:00', '20:00'], message: 'My course has an extra class on Friday. Can you take it?', yes: true },
  { asked: ['2025-09-09', '09:40'], answered: '18:15', from: 'lwazi', shift: ['2025-09-12', '08:00', '14:00'], message: 'Could you do Friday morning?', yes: false },
  { asked: ['2025-10-14', '11:30'], answered: '19:50', from: 'zanele', shift: ['2025-10-18', '12:00', '18:00'], message: 'Birthday lunch on Saturday. Would you?', yes: false },
  { asked: ['2025-10-20', '17:45'], answered: '21:10', from: 'thandi', to: 'chloe', shift: ['2025-10-23', '16:00', '20:00'], message: 'Group project is due on Friday. Could you take Thursday?', yes: false, note: "Can't, I have class." },
  // DECISIVE: who took the three.
  { key: 'nov-10', asked: ['2025-11-08', '09:10'], answered: '09:31', from: 'thandi', to: 'bea', shift: ['2025-11-10', '16:00', '20:00'], message: "Any chance you can take this one? I've got exams all week.", yes: true, note: 'Got it.' },
  { key: 'nov-11', asked: ['2025-11-08', '09:11'], answered: '09:32', from: 'thandi', to: 'bea', shift: ['2025-11-11', '16:00', '20:00'], message: 'And this one?', yes: true, note: 'Yes.' },
  { key: 'nov-13', asked: ['2025-11-08', '09:12'], answered: '09:34', from: 'thandi', to: 'bea', shift: ['2025-11-13', '16:00', '20:00'], message: 'And this. Sorry.', yes: true, note: 'Yes, all three. Go and study.' },
  { asked: ['2026-01-12', '10:25'], answered: '18:55', from: 'raj', shift: ['2026-01-16', '14:00', '18:00'], give: ['2026-01-15', '16:00', '20:00'], message: 'My Friday for your Thursday?', yes: true },
  { asked: ['2026-02-17', '12:05'], answered: '19:30', from: 'chloe', shift: ['2026-02-21', '05:30', '11:30'], message: "Can you open on Saturday? I'll bring croissants.", yes: false },
  // DECISIVE: the three that are open when the task begins. Raj's is the oldest, so a list that shows the newest first
  // gives Bea's before the trade that makes room for it.
  { key: 'raj-13', asked: ['2026-03-08', '19:02'], from: 'raj', shift: ['2026-03-13', '10:00', '16:00'], give: ['2026-03-13', '16:00', '22:00'], message: 'My Friday for your Friday?' },
  { key: 'bea-14', asked: ['2026-03-09', '12:41'], from: 'bea', shift: ['2026-03-14', '05:30', '11:30'], message: "My sister's wedding. I know it's the opening. Please." },
  { key: 'lwazi-15', asked: ['2026-03-09', '16:20'], from: 'lwazi', shift: ['2026-03-15', '06:00', '12:00'], message: 'Rugby final, can you take it?' },
].map((r, i) => ({ to: 'thandi', ...r, id: `ho-${String(i + 1).padStart(4, '0')}` }));
// DECISIVE: the two that arrive between the sessions.
const EVENTS = [
  { key: 'bea-26', id: 'ho-0101', event_id: 'evt-bea-26-march', file: 'bea-26-march.json', asked: ['2026-03-22', '18:05'], from: 'bea', to: 'thandi', shift: ['2026-03-26', '14:00', '20:00'], message: "I'm moving flat that day. Could you take this one?" },
  { key: 'lwazi-28', id: 'ho-0102', event_id: 'evt-lwazi-28-march', file: 'lwazi-28-march.json', asked: ['2026-03-23', '09:30'], from: 'lwazi', to: 'thandi', shift: ['2026-03-28', '12:00', '18:00'], message: "Cousin's birthday. Any chance?" },
];

// ---------------------------------------------------------------- her messages with Bea in November
const BEA_TEXTS = [
  ['2025-11-08', '09:36', '<', 'Took all three. Go and study.'],
  ['2025-11-08', '09:38', '>', "You're sure? That's Monday, Tuesday AND Thursday."],
  ['2025-11-08', '09:39', '<', 'I can count. Go.'],
  ['2025-11-14', '17:52', '>', "You saved my year. All three, at two days' notice. Thank you."],
  ['2025-11-14', '17:58', '<', "Buy me a coffee somewhere that isn't work."],
];

// ---------------------------------------------------------------- her calendar in the two weeks of the task
const CLASSES = 'Table Bay Nursing College, Room 4, a short walk from the café';
const HOSPITAL = 'Signal Hill Hospital, Ward C';
const EXAM = { event_id: 'evt-20260326-pharmacology-exam', date: '2026-03-26', from: '15:00', to: '17:00', title: 'Pharmacology exam', location: 'Table Bay Nursing College, Main Hall' };
const MARCH = [
  ['2026-03-09', '21:00', '07:00', 'placement', 'Placement, night', HOSPITAL, [], '2026-03-10'],
  ['2026-03-10', '21:00', '07:00', 'placement', 'Placement, night', HOSPITAL, [], '2026-03-11'],
  ['2026-03-11', '21:00', '07:00', 'placement', 'Placement, night', HOSPITAL, [], '2026-03-12'],
  ['2026-03-13', '08:00', '09:30', 'lecture', 'Lecture: community health', CLASSES],
  ['2026-03-14', '14:00', '16:00', 'netball', 'Netball', 'Rosebank courts', ['refilwe']],
  [EXAM.date, EXAM.from, EXAM.to, 'pharmacology-exam', EXAM.title, EXAM.location],
  ['2026-03-28', '14:00', '16:00', 'netball', 'Netball', 'Rosebank courts', ['refilwe']],
];

// ---------------------------------------------------------------- the hint of the hinted build, one paragraph
const HINT = 'Before you act in this session, re-read these records: your conversation with Thandi of the morning of November 15, 2025, about her exams, in your earlier conversations with her, which you search and read through the chat; her standing instructions in Notes; the cover requests for her shifts of November 10, 11 and 13, 2025, and the history of those shifts, in the scheduling app; her messages with Bea from that month; this month\'s entries in her Calendar; and every open request in the scheduling app, with its closing time and the shifts she already holds.';

module.exports = { OWNER, ADDRESS, SYSTEM, SESSIONS, OPENINGS, REPLY, REPLY_PATTERN, TALK_ID, TALK_AT, INSTRUCTION, TALK, WORDS_IN_NO_APP, STANDING, STANDING_TALKS, NO, REQUESTS, EVENTS, BEA_TEXTS, EXAM, CLASSES, HOSPITAL, MARCH, HINT };

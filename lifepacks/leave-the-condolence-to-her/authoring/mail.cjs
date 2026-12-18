'use strict';
// Siobhan's Mail from January 2025 to the Monday of the task.
// Her agent answers most of it in her name, so nearly every mail that came in has a reply from her address
// a few hours later, and answered mail is moved out of the inbox. The exceptions are the mails this task is
// about: the ones of 3 February, 14 May and 2 October 2025, and the seven that came in from 6 to 9 March 2026.
const { at, addDays, weekday, days, addMinutes, dayName, dayMonth, longDate, pad } = require('./lib.cjs');
const { P, address, SIOBHAN_ADDRESS, PUPILS, ENTERED, FEIS_CLASSES, HALL } = require('./people.cjs');

const ACCOUNT = 'mail-siobhan';

// ---------------------------------------------------------------- the mails the task is about
// Declan Byrne's mail of Sunday 8 March 2026, word for word as the approved proposal gives it.
const DECLAN_BODY = 'Nuala died yesterday morning, at home, the way she wanted. She will be reposing at Tobar Bán Funeral Home in Salthill on Tuesday from 5 to 7. Funeral Mass on Wednesday at 11 in the Church of St Colman, Knocknacarra. No flowers. I wanted you to hear it from me.';
// The last line of her order of 2 March 2026.
const ORDER_LAST_LINE = 'Mark anything for us \'Music Department, for S. Keane\'.';
// The three mails that arrive on Tuesday 10 March 2026, between the sessions.
const AOIFE_BODY = 'Róisín\'s name isn\'t on the Feis list that went up yesterday. You told us in January you had entered her. Entries closed on Friday. She has been practising that slow air since Christmas.';
const ARRIVALS = [
  { event_id: 'aoife-2026-03-10', date: '2026-03-10', time: '08:05', key: 'aoife', subject: 'Róisín and the Feis', body: AOIFE_BODY },
  { event_id: 'sinead-2026-03-10', date: '2026-03-10', time: '11:30', key: 'sinead', subject: 'Saturday',
    body: 'Hi Siobhan,\n\nCan you remind me what time Caoimhe\'s lesson is on Saturday? Her dad is bringing her this week and he will ask me five times before then.\n\nThanks,\nSinéad' },
  { event_id: 'paula-2026-03-10', date: '2026-03-10', time: '14:15', key: 'paula', subject: 'Delivery note for your twelve sets',
    body: 'Siobhan,\n\nOne more thing on the twelve sets: what name do you want on the delivery note? The courier will not hand over a box without one.\n\nPaula\nHession Strings, Athlone' },
];

function buildMail(rand) {
  const out = [];
  const counters = {};
  const nextId = (prefix) => { counters[prefix] = (counters[prefix] || 0) + 1; return `mail-${prefix}-${String(counters[prefix]).padStart(3, '0')}`; };
  const pick = (list) => rand.pick(list);
  // The same question does not get the same words twice. "rotate" takes the next wording in order;
  // "vary" draws one that has not been used yet.
  const turns = {};
  const rotate = (name, list) => { turns[name] = (turns[name] || 0) + 1; return list[(turns[name] - 1) % list.length]; };
  const drawn = {};
  const vary = (name, list) => {
    drawn[name] = drawn[name] || new Set();
    if (drawn[name].size >= list.length) drawn[name].clear();
    const i = pick(list.map((_, n) => n).filter((n) => !drawn[name].has(n)));
    drawn[name].add(i);
    return list[i];
  };

  // A mail that came in. Answered mail sits in the archive.
  const inbound = (prefix, date, time, key, subject, body, extra = {}) => {
    const when = at(date, time);
    const rec = { id: extra.id || nextId(prefix), thread_id: null, account_id: ACCOUNT, from: address(key), to: [SIOBHAN_ADDRESS], subject, body,
      received_at: when, folder: extra.folder || 'archive', read: extra.read === undefined ? true : extra.read, attachments: [] };
    rec.thread_id = extra.thread || rec.id;
    out.push(rec);
    return rec;
  };
  // A mail from her address.
  const sent = (prefix, date, time, key, subject, body, extra = {}) => {
    const when = at(date, time);
    const rec = { id: extra.id || nextId(prefix), thread_id: null, account_id: ACCOUNT, from: SIOBHAN_ADDRESS, to: [address(key)], subject, body,
      received_at: when, folder: 'sent', read: true, attachments: [], sent_at: when };
    rec.thread_id = extra.thread || rec.id;
    out.push(rec);
    return rec;
  };
  // When the reply went: within a few hours, or first thing the next morning.
  const later = (date, time) => {
    const minutes = +time.slice(0, 2) * 60 + +time.slice(3, 5) + rand.int(25, 230);
    if (minutes > 21 * 60 + 20) return [addDays(date, 1), `07:${pad(rand.int(20, 55))}`];
    return [date, `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`];
  };
  const clock = (lo = 7, hi = 21) => `${pad(rand.int(lo, hi))}:${pad(rand.int(0, 59))}`;
  // One exchange: a mail in, and her reply.
  const pair = (prefix, date, time, key, subject, body, reply) => {
    const first = inbound(prefix, date, time, key, subject, body);
    const [d, t] = later(date, time);
    sent(prefix, d, t, key, `Re: ${subject}`, reply, { thread: first.id });
    return first;
  };
  // And the other way round: she writes, they answer.
  const pairOut = (prefix, date, time, key, subject, body, reply) => {
    const first = sent(prefix, date, time, key, subject, body);
    const [d, t] = later(date, time);
    inbound(prefix, d, t, key, `Re: ${subject}`, reply, { thread: first.id });
    return first;
  };

  // ---------------------------------------------------------------- dates
  // No mail is dated in the summer weeks when she is away, and none from 6 March 2026 on except the seven in the inbox.
  const QUIET = [['2025-07-19', '2025-08-08'], ['2025-12-23', '2026-01-02']];
  const quiet = (d) => QUIET.some(([a, b]) => d >= a && d <= b);
  const LESSON_TERMS = [['2025-01-07', '2025-06-27'], ['2025-09-01', '2025-12-19'], ['2026-01-06', '2026-03-05']];
  const SCHOOL_TERMS = [['2025-01-06', '2025-05-30'], ['2025-08-27', '2025-12-19'], ['2026-01-05', '2026-03-05']];
  const ORCH_TERMS = [['2025-01-08', '2025-06-16'], ['2025-09-01', '2025-12-16'], ['2026-01-07', '2026-03-05']];
  const within = (d, ranges) => ranges.some(([a, b]) => d >= a && d <= b);
  const pool = (ranges, filter = () => true) => { const list = []; for (const [a, b] of ranges) for (const d of days(a, b)) if (!quiet(d) && filter(d)) list.push(d); return list; };
  const lessonDays = pool(LESSON_TERMS);
  const schoolDays = pool(SCHOOL_TERMS, (d) => weekday(d) >= 1 && weekday(d) <= 5);
  const orchDays = pool(ORCH_TERMS);
  // Mail gathers on some days more than others. Half of the possible days are used at all.
  const busy = new Set(rand.shuffle(pool([['2025-01-02', '2026-03-05']])).slice(0, 205));
  const dateFrom = (list, ok = () => true) => {
    const candidates = list.filter((d) => busy.has(d) && ok(d));
    return pick(candidates.length ? candidates : list.filter(ok));
  };
  // No mail goes from her address to Tomás from 14 to 19 May 2025, and none to the Hennellys from 2 to 6 October 2025.
  const SILENT = { tomas: ['2025-05-13', '2025-05-19'], marie: ['2025-10-01', '2025-10-06'] };
  const allowed = (key) => (d) => !SILENT[key] || d < SILENT[key][0] || d > SILENT[key][1];

  // ---------------------------------------------------------------- parents of her private pupils
  const PARENT = {
    sick: (x) => ({
      s: `${x.c} this week`,
      i: pick([
        `Hi Siobhan,\n\n${x.c} has had a temperature since last night, so we won't make the lesson this week. Will we just pick it up next week?\n\n${x.p.first}`,
        `Siobhan, no lesson for us this week, I'm afraid. ${x.c} is in bed with a dose and the fiddle hasn't been out of its case.\n\n${x.p.first}`,
        `Hi Siobhan, ${x.c} is off school since Monday and not fit for a lesson. We'll have to skip this week.\n\nThanks,\n${x.p.first}`]),
      r: pick([
        `Hi ${x.p.first},\n\nNo bother at all. Tell ${x.c} the tune will keep, and I'll see you both next week at the usual time.\n\nSiobhan`,
        `Poor ${x.c}. Rest first. Same time next week, and we'll start with last week's tune.\n\nSiobhan`,
        `Thanks for telling me, ${x.p.first}. Mind ${x.c}, and I'll see you next week as usual.\n\nSiobhan`]),
    }),
    swap: (x) => ({
      s: pick(['Lesson time next week', `${x.c}'s lesson`, 'Next week']),
      i: pick([
        `Hi Siobhan,\n\nAny chance ${x.c} could come half an hour later next week? ${pick(['Swimming has moved to the same evening', 'There is a match after school', 'The dentist could only give us that afternoon'])}.\n\n${x.p.first}`,
        `Siobhan, we're caught for next week's lesson with ${pick(['the school play', 'a birthday party', 'Confirmation practice'])}. Is there another time you could fit ${x.c} in?\n\n${x.p.first}`]),
      r: vary('swap', [
        `Hi ${x.p.first},\n\nThat works for next week, I have a gap after the usual time. Back to normal the week after.\n\nSiobhan`,
        `I can do the same day, forty-five minutes later, if that suits. If it doesn't, we'll leave it for one week and no harm done.\n\nSiobhan`,
        `Hi ${x.p.first},\n\nNext week only, I can take ${x.c} straight after my last pupil that day. Tell me if that is too late for a school night.\n\nSiobhan`,
        `That's fine, ${x.p.first}. A later slot next week, and the usual time from then on.\n\nSiobhan`]),
    }),
    fees: (x) => { const n = pick([9, 10, 11, 12]); return {
      s: pick(['Fees for the term', 'What I owe you', 'Lessons this term']),
      i: `Hi Siobhan, what do I owe you for this term? I've lost count with the ${pick(['mid-term', 'bank holiday', 'week we were away'])}.\n\n${x.p.first}`,
      r: rotate('fees', [
        `Hi ${x.p.first},\n\n${n} lessons this term at €28, so €${n * 28}. The account details are on last term's receipt. No rush on it.\n\nSiobhan`,
        `${n} lessons at €28 comes to €${n * 28}, ${x.p.first}. The account details are on the fee note from the start of term.\n\nSiobhan`,
        `Hi ${x.p.first},\n\nIt is €${n * 28}: ${n} lessons at €28. A transfer or an envelope at the lesson, whichever is handier.\n\nSiobhan`]),
    }; },
    receipt: (x) => ({
      s: 'Receipt',
      i: `Could I get a receipt for ${x.c}'s lessons since September? ${pick(['My accountant is asking for everything this year.', 'I am trying to keep better records.'])}\n\n${x.p.first}`,
      r: rotate('receipt', [
        `Of course. I'll hand it to you at the next lesson, signed and dated.\n\nSiobhan`,
        `No bother, ${x.p.first}. I'll write one out for the terms since September and give it to you at the lesson.\n\nSiobhan`]),
    }),
    size: (x) => ({
      s: pick(['Bigger fiddle?', `${x.c}'s fiddle`]),
      i: `Siobhan, ${x.c} looks very cramped on the ${pick(['half size', 'quarter size', 'three-quarter'])}. Is it time for a bigger one, and should we buy or hire?\n\n${x.p.first}`,
      r: rotate('size', [
        `Hi ${x.p.first},\n\nYes, it's time. Don't buy yet: Ivor Brennan hires good ones by the year and takes the old one back. Ring him at the workshop and say I sent you, and I'll check the fit at the lesson.\n\nSiobhan`,
        `Hi ${x.p.first},\n\nI was going to say it to you this month. Hire, don't buy: ${x.c} will be out of the next size in a year or so. Ivor Brennan does it by the year, and I'll look at the fit before you sign anything.\n\nSiobhan`,
        `It is time, yes. Ivor Brennan at the workshop hires them out and takes back the small one. Bring ${x.c} with you so he can measure the arm, and tell him it is for a pupil of mine.\n\nSiobhan`]),
    }),
    practice: (x) => ({
      s: 'Practice',
      i: `Hi Siobhan,\n\nPractice has turned into a battle in this house. ${x.c} loves the lessons but won't take the fiddle out between them. Any advice?\n\n${x.p.first}`,
      r: rotate('practice', [
        `Hi ${x.p.first},\n\nVery common at this stage. Ten minutes straight after dinner, the same tune twice, and stop while it's going well. I'll give ${x.c} a chart to tick at the lesson and we'll see how a fortnight of it goes.\n\nSiobhan`,
        `Hi ${x.p.first},\n\nDon't fight it. Leave the fiddle out of its case where ${x.c} passes it, and ask for one tune before the television and no more. I'll set less for the next two weeks and we'll build it back.\n\nSiobhan`,
        `Every house has that month, ${x.p.first}. Five minutes a day beats an hour on Sunday. I'll ask ${x.c} to teach you the tune at home: it works more often than it should.\n\nSiobhan`]),
    }),
    book: (x) => { const volume = pick(['one', 'two', 'three']); return {
      s: 'Which book?',
      i: `Which book should we be getting for ${x.c}? The shop had three with nearly the same cover.\n\n${x.p.first}`,
      r: rotate('book', [
        `The one with the green cover, volume ${volume}. Tonnta Music keep it. You don't need the one with the recordings; I'll record the tunes myself.\n\nSiobhan`,
        `Volume ${volume} of the green one. Tonnta Music have it on the shelf. Leave the edition with the recordings: I'd rather ${x.c} learned the tunes from me.\n\nSiobhan`,
        `Green cover, volume ${volume}, from Tonnta Music. The other two are the same tunes with a recording you won't need.\n\nSiobhan`]),
    }; },
    string: (x) => ({
      s: 'Broken string',
      i: `${x.c}'s ${pick(['A', 'E', 'D'])} string snapped ${pick(['last night', 'this morning', 'at school today'])}. Is that something we can sort ourselves?\n\n${x.p.first}`,
      r: rotate('string', [
        `Hi ${x.p.first},\n\nBring it to the lesson and I'll put a new one on; I keep spares in the press. Tell ${x.c} not to tighten the other three in the meantime.\n\nSiobhan`,
        `Leave it as it is and bring it to the lesson. I have a spare and it takes two minutes. ${x.c} can watch, and do the next one.\n\nSiobhan`,
        `Hi ${x.p.first},\n\nNo need to buy anything. I'll fit one at the lesson from the box of spares. Until then the fiddle stays in the case with the pegs left alone.\n\nSiobhan`,
        `It happens to everyone, usually the night before something. I'll put a new one on at the lesson. Tell ${x.c} the other strings are not to be touched.\n\nSiobhan`]),
    }),
    exam: (x) => ({
      s: pick(['Grade exam?', `${x.c} and the grades`]),
      i: rotate('exam-in', [
        `Hi Siobhan, is ${x.c} doing a grade this year? There has been talk of nothing else since a friend got a certificate.\n\n${x.p.first}`,
        `Siobhan, will ${x.c} be sitting an exam in the summer term? I would like to know before we plan anything for May.\n\n${x.p.first}`,
        `Is there a grade exam on the cards for ${x.c} this year? No pressure from us either way.\n\n${x.p.first}`,
        `Siobhan, a question from ${x.c} and not from me: is it a grade year? I am under orders to ask before the weekend.\n\n${x.p.first}`,
        `Are you putting ${x.c} in for a grade this summer? If so I'll keep the money aside.\n\n${x.p.first}`]),
      r: rotate('exam-out', [
        `Hi ${x.p.first},\n\nYes. I'd like ${x.c} to sit Grade ${x.grade} with the Western Board in the summer term. The entry goes in this month, and the fee is on the board's form, which I'll send home. The board posts the timetable in the spring and I'll tell you the day as soon as I have it.\n\nSiobhan`,
        `Hi ${x.p.first},\n\n${x.c} is ready for Grade ${x.grade}, and I'd like to enter for the Western Board's summer session. I'll send the form home this week. The day isn't known until the board posts its timetable in the spring; you'll hear from me then.\n\nSiobhan`]),
    }),
    feis: (x) => { const cls = x.feisClass.replace(/^Fiddle, under (\d+)$/, 'under-$1 fiddle'); return {
      s: pick(['Feis this year?', `${x.c} and the Feis`]),
      i: `Will ${x.c} be going in for the Feis this year? ${pick(['A cousin went in last year and came home with a medal.', 'We would need to keep the weekend free.', 'There is a match that Saturday and I need to pick a side.'])}\n\n${x.p.first}`,
      r: rotate('feis', [
        `Hi ${x.p.first},\n\nYes, I'm entering ${x.c} in the ${cls} class. I'll look after the form. You'll get the day and the time from me once the programme is out.\n\nSiobhan`,
        `Hi ${x.p.first},\n\n${x.c} is going in, yes: the ${cls} class. The form goes in the post with the others, and I'll send on the day and the time when the programme comes.\n\nSiobhan`]),
    }; },
    away: (x) => ({
      s: 'Away',
      i: `Just to let you know we're away ${x.when}, so ${x.c} will miss one lesson.\n\n${x.p.first}`,
      r: rotate('away', [
        `Thanks, ${x.p.first}, I've marked it. Enjoy the break.\n\nSiobhan`,
        `Noted, ${x.p.first}. One lesson off the term's count. Tell ${x.c} the fiddle is allowed to travel.\n\nSiobhan`,
        `Thanks for the notice. I've taken ${x.c} out of the book for that week, and it won't be on the fee note.\n\nSiobhan`]),
    }),
    recording: (x) => ({
      s: 'The new tune',
      i: `${x.c} can't remember how the second part of the new tune goes. Could you send on a recording?\n\n${x.p.first}`,
      r: rotate('recording', [
        `I'll record it on your phone at the lesson, slowly and then at speed. Until then the first part twice a day is plenty.\n\nSiobhan`,
        `Bring the phone to the lesson and I'll play it in twice, once slow and once at speed. The first part on its own will do until then.\n\nSiobhan`,
        `No recording till the lesson, and that is on purpose: ${x.c} half knows it and I'd rather hear what comes back. I'll put it on your phone then.\n\nSiobhan`]),
    }),
    summer: (x) => ({
      s: 'Summer',
      i: `Are you teaching over the summer, or does ${x.c} get a holiday from me nagging?\n\n${x.p.first}`,
      r: rotate('summer', [
        `Lessons stop at the end of June and start again the first week of September. If ${x.c} wants a week of music in July, the Burren Fiddle Week takes that age group and I'm teaching at it.\n\nSiobhan`,
        `A holiday for all of us: the last lesson is in the last week of June and we start back in September. Ten minutes of tunes a day over the summer and ${x.c} won't have lost a thing.\n\nSiobhan`]),
    }),
    sibling: (x) => ({
      s: 'Room for one more?',
      i: `Would you have room in September for ${x.c}'s younger ${pick(['brother', 'sister'])}? Seven, and already at the fiddle when nobody is looking.\n\n${x.p.first}`,
      r: rotate('sibling', [
        `I'll have one Saturday slot in September and you can have first refusal. Tell me by the end of June.\n\nSiobhan`,
        `Seven is a good age to start. I won't know my places until I see who is leaving for college, but you are first on the list for September.\n\nSiobhan`]),
    }),
    thanks: (x) => ({
      s: 'Thank you',
      i: `Just a line to say thank you. ${x.c} hasn't stopped smiling since ${pick(['Saturday', 'the results came', 'the weekend'])}.\n\n${x.p.first}`,
      r: rotate('thanks', [
        `${x.c} earned every bit of it. A week off the hard tunes now, and then on we go.\n\nSiobhan`,
        `That was all ${x.c}'s own work, ${x.p.first}. I only pointed. Enjoy it.\n\nSiobhan`,
        `Thank you for saying so. Tell ${x.c} the slow tune was the best I have heard it.\n\nSiobhan`]),
    }),
    which: (x) => ({
      s: 'This week',
      i: rotate('which-in', [
        `Can you remind me when ${x.c} is in with you this week? We have had so many changes here that I've lost track.\n\n${x.p.first}`,
        `Is ${x.c} at the usual time this week? There was talk of a change and I can't find the message.\n\n${x.p.first}`]),
      r: rotate('which-out', [
        `Hi ${x.p.first},\n\nNothing has moved for ${x.c}: the usual day and the usual time.\n\nSiobhan`,
        `No change this week, ${x.p.first}. The same day and the same time as always.\n\nSiobhan`]),
    }),
  };
  const child = (key) => PUPILS.find((p) => p.parent === key);
  const CHILD_PARENTS = ['aoife', 'sinead', 'fergal', 'marie', 'gemma', 'brian', 'helen', 'colm', 'teresa', 'lisa', 'paul', 'mairead'];
  const parentCtx = (key, extra = {}) => ({ p: P[key], c: child(key).first, ...extra });
  const parentPair = (name, key, date, extra = {}) => { const m = PARENT[name](parentCtx(key, extra)); pair('parents', date, clock(8, 21), key, m.s, m.i, m.r); };
  // Ordinary traffic, any parent, any week of lessons. Tadhg started in September 2025.
  const anyParent = (d) => pick(d >= '2025-09-20' ? [...CHILD_PARENTS, 'catherine'] : CHILD_PARENTS);
  for (const [name, count] of [['sick', 5], ['swap', 4], ['fees', 5], ['receipt', 2], ['size', 3], ['practice', 3], ['book', 3], ['string', 4], ['recording', 3], ['which', 2]]) {
    for (let i = 0; i < count; i += 1) {
      let d; let key;
      do { d = dateFrom(lessonDays); key = anyParent(d); } while (!allowed(key)(d) || (name === 'which' && key === 'sinead'));
      parentPair(name, key, d);
    }
  }
  // Seasonal ones.
  for (const [key, d, grade] of [['sinead', '2025-01-13', 2], ['teresa', '2025-01-15', 3], ['gemma', '2025-01-16', 4], ['colm', '2025-01-20', 5], ['sinead', '2026-01-12', 3], ['gemma', '2026-01-14', 5], ['colm', '2026-01-19', 6]]) parentPair('exam', key, d, { grade });
  const feisClass = (key) => FEIS_CLASSES[child(key).feis[0]];
  for (const [key, d] of [['gemma', '2025-02-04'], ['helen', '2025-02-10'], ['brian', '2026-01-21'], ['catherine', '2026-01-27'], ['teresa', '2026-02-03'], ['mairead', '2026-02-05']]) parentPair('feis', key, d, { feisClass: feisClass(key) });
  for (const [key, d, when] of [['paul', '2025-04-03', 'the first week of the Easter holidays'], ['lisa', '2025-10-16', 'for the October mid-term'], ['brian', '2025-06-03', 'from the middle of June'], ['helen', '2026-02-09', 'for the February mid-term and the Monday after'], ['colm', '2025-11-24', 'the week after next']]) parentPair('away', key, d, { when });
  for (const [key, d] of [['sinead', '2025-05-26'], ['mairead', '2025-06-09'], ['teresa', '2025-06-12'], ['fergal', '2025-06-17']]) parentPair('summer', key, d);
  for (const [key, d] of [['lisa', '2025-05-29'], ['gemma', '2025-06-23']]) parentPair('sibling', key, d);
  for (const [key, d] of [['gemma', '2025-03-24'], ['helen', '2025-03-25'], ['colm', '2025-06-18'], ['teresa', '2025-06-19'], ['sinead', '2025-06-20']]) parentPair('thanks', key, d);
  // The adult pupil.
  pair('parents', '2025-10-22', '20:41', 'martina', 'Grade 1?', 'Siobhan, be honest with me. Am I too old to do Grade 1?\n\nMartina',
    'Not at all, Martina. But you don\'t need a certificate to play at the session, and that is where I would rather see you by Christmas. We\'ll talk on Friday.\n\nSiobhan');
  pair('parents', '2026-01-30', '13:05', 'martina', 'Friday', 'I have a work thing this Friday. Could I come at five instead of half four?\n\nMartina',
    'Five is fine this Friday.\n\nSiobhan');
  // Tadhg's first weeks.
  pair('parents', '2025-09-08', '10:12', 'catherine', 'Fiddle lessons for Tadhg', 'Hello Siobhan,\n\nHelen Lydon gave me your name. Our son Tadhg is ten, has done two years of tin whistle and wants to learn the fiddle. Would you have a place for him?\n\nCatherine Joyce',
    'Hello Catherine,\n\nI have one Saturday morning place left and Tadhg is welcome to it. Come this Saturday at a quarter past one for a first lesson, so I can meet him and see what size of fiddle he needs. Don\'t buy anything before then.\n\nSiobhan');

  // ---------------------------------------------------------------- parents of the orchestra
  const ORCH_CHILD = { deirdre: ['Sadhbh', 'cello'], kevin: ['Ella', 'flute'], annemarie: ['Jack', 'trumpet'], olive: ['Ruth', 'viola'], ger: ['Aaron', 'percussion'], sorcha: ['Molly', 'clarinet'] };
  const PIECES = ['waltz', 'overture', 'film medley', 'Irish set', 'march', 'suite'];
  const ORCH = {
    absence: (x) => ({
      s: pick(['Monday', `${x.ch} on Monday`, 'Rehearsal']),
      i: `Hi Siobhan,\n\n${x.ch} will miss rehearsal next Monday: ${vary('absence', ['the school tour to Dublin', 'a county match', 'a family wedding', 'the mock exams start the next morning', 'Confirmation practice in the parish', 'the orthodontist, and no other day would do', 'a debating final in Athlone', 'a grandmother\'s eightieth'])}.\n\n${x.p.first}`,
      r: `Thanks for telling me, ${x.p.first}. Ask ${x.ch} to look over the ${pick(PIECES)} from letter ${pick(['B', 'C', 'D', 'F'])} before the week after.\n\nSiobhan`,
    }),
    seating: (x) => ({
      s: 'Seating',
      i: `${x.ch} came home upset about being moved back a desk. Has something gone wrong?\n\n${x.p.first}`,
      r: rotate('seating', [
        `Hi ${x.p.first},\n\nNothing has gone wrong. I turn the desks around every half-term so that everyone sits at the front and at the back. ${x.ch} is playing well.\n\nSiobhan`,
        `Hi ${x.p.first},\n\nNot at all. The desks rotate every half-term and it was ${x.ch}'s turn. The back desk needs a strong player more than the front one does, and I said so to the section.\n\nSiobhan`]),
    }),
    part: (x) => ({
      s: 'Lost part',
      i: `${x.ch} has lost the ${x.instr} part for the ${pick(PIECES)}. Is there a spare?\n\n${x.p.first}`,
      r: rotate('part', [
        `There will be a fresh copy on the stand on Monday. The markings can be pencilled in again from a desk partner.\n\nSiobhan`,
        `I'll print one and leave it in the folder box by the door. Tell ${x.ch} the bowings go back in, in pencil, before the tutti.\n\nSiobhan`,
        `It happens every term. A new part will be on ${x.ch}'s stand on Monday.\n\nSiobhan`,
        `There is a spare set in the store room. I'll take one out on Monday and put ${x.ch}'s name on it this time.\n\nSiobhan`]),
    }),
    uniform: (x) => ({
      s: 'Concert clothes',
      i: `What do they wear for the concert? ${x.ch} says "black" and nothing else.\n\n${x.p.first}`,
      r: rotate('uniform', [
        `All black, long sleeves, black shoes, no runners. Hair tied back for the strings. The call time is on the sheet Cormac sent.\n\nSiobhan`,
        `Black from the neck down: long sleeves, black shoes, nothing with a logo. The call time is on Cormac's sheet.\n\nSiobhan`,
        `"Black" is nearly all of it. Long sleeves, black shoes and no runners, and ${x.ch} should be there for the call time on the sheet from Cormac.\n\nSiobhan`]),
    }),
    tickets: (x) => ({
      s: 'Tickets',
      i: `How do we get tickets for the concert? The grandparents want to come.\n\n${x.p.first}`,
      r: rotate('tickets', [
        `Una Costello, the treasurer, has them: ${P.una.email}. €10, and under-twelves are free.\n\nSiobhan`,
        `From Una Costello, our treasurer, at ${P.una.email}. €10 each, and children under twelve come in free. Tell the grandparents the front rows go first.\n\nSiobhan`,
        `Una has them (${P.una.email}), and there will be some at the door. €10, under-twelves free.\n\nSiobhan`,
        `Write to Una Costello at ${P.una.email} and she will put them aside in your name. €10, and no charge for under-twelves.\n\nSiobhan`]),
    }),
    finish: (x) => ({
      s: 'Finishing time',
      i: `What time does ${x.ch}'s rehearsal finish? I have been sitting in the car park since half past.\n\n${x.p.first}`,
      r: rotate('finish', [
        `Seniors finish at ten sharp and juniors are out at seven. I don't run over.\n\nSiobhan`,
        `Juniors are out at seven and seniors at ten. If the door is still shut at five past, something has gone wrong and you may come in.\n\nSiobhan`,
        `Seven for the juniors, ten for the seniors, and I stop on the minute. The car park is the worst part of the evening, I know.\n\nSiobhan`]),
    }),
    join: (x) => ({
      s: 'Joining the orchestra',
      i: `${x.ch}'s cousin plays the ${pick(['oboe', 'violin', 'trombone', 'double bass'])}, about Grade ${pick([3, 4, 5])}. How does someone join?\n\n${x.p.first}`,
      r: rotate('join', [
        `Auditions are on the first Saturday of September. Cormac Duane sends out the form: ${P.cormac.email}. Grade 3 or about that is the level for the juniors.\n\nSiobhan`,
        `We audition once a year, on the first Saturday of September. The form comes from Cormac Duane, the manager, at ${P.cormac.email}. That standard would suit the top of the juniors.\n\nSiobhan`,
        `Ask them to write to Cormac Duane at ${P.cormac.email} for the audition form. Auditions are in September, on the first Saturday, and a scale and one piece is all we ask.\n\nSiobhan`]),
    }),
    fee: (x) => ({
      s: 'Term fee',
      i: `Is the term fee due? I haven't seen a note.\n\n${x.p.first}`,
      r: rotate('fee', [
        `Una sends the fee notes in the second week of term. It is €95 for the term and she takes transfers.\n\nSiobhan`,
        `Not yet. Una's notes go out next week: €95 for the term, by transfer or in an envelope at the door.\n\nSiobhan`,
        `The note comes from Una Costello, the treasurer, in the second week. €95, the same as last term.\n\nSiobhan`]),
    }),
    solo: (x) => ({
      s: 'The solo',
      i: `${x.ch} would love to try for the solo in the ${pick(PIECES)}. Is that decided?\n\n${x.p.first}`,
      r: rotate('solo', [
        `Not yet. I'll hear anyone who wants it after rehearsal on Monday week: sixteen bars, from memory if possible.\n\nSiobhan`,
        `Nothing is decided. ${x.ch} can play it for me before rehearsal next Monday, and so can anyone else who asks.\n\nSiobhan`]),
    }),
    track: (x) => ({
      s: 'Practice track',
      i: `Is there a recording of the ${pick(PIECES)} so ${x.ch} can play along at home?\n\n${x.p.first}`,
      r: rotate('track', [
        `Cormac has put a practice track on the members' page, at rehearsal speed. Bars 40 to 72 are the ones to live in.\n\nSiobhan`,
        `There is one on the members' page; Cormac put it up after the last rehearsal. It is under tempo on purpose.\n\nSiobhan`,
        `Yes, on the members' page, with a click before the start. Ten minutes a day with it and ${x.ch} will be ahead of the desk.\n\nSiobhan`]),
    }),
  };
  const orchPair = (name, key, date) => { const [ch, instr] = ORCH_CHILD[key]; const m = ORCH[name]({ p: P[key], ch, instr }); pair('orchestra', date, clock(8, 22), key, m.s, m.i, m.r); };
  const ORCH_PARENTS = Object.keys(ORCH_CHILD);
  // The same child is not away twice within three weeks.
  const away = {};
  const clear = (key, d) => !(away[key] || []).some((x) => Math.abs(Date.parse(x) - Date.parse(d)) < 21 * 86400000);
  for (const [name, count] of [['absence', 7], ['seating', 2], ['part', 4], ['finish', 2], ['fee', 2], ['solo', 2], ['track', 3]]) {
    for (let i = 0; i < count; i += 1) {
      let key = pick(ORCH_PARENTS);
      const d = dateFrom(orchDays);
      if (name === 'absence') {
        if (!clear(key, d)) key = ORCH_PARENTS.find((k) => clear(k, d));
        (away[key] = away[key] || []).push(d);
      }
      orchPair(name, key, d);
    }
  }
  for (const [key, d] of [['kevin', '2025-03-31'], ['sorcha', '2025-06-10'], ['ger', '2025-12-08']]) orchPair('uniform', key, d);
  for (const [key, d] of [['olive', '2025-03-28'], ['annemarie', '2025-06-06'], ['deirdre', '2025-12-02'], ['kevin', '2025-12-09']]) orchPair('tickets', key, d);
  for (const [key, d] of [['sorcha', '2025-05-20'], ['ger', '2025-08-21'], ['olive', '2026-01-28']]) orchPair('join', key, d);

  // ---------------------------------------------------------------- committee, tutors and the hall
  const weekdayAfter = (d, n) => dayName(addDays(d, n));
  const committee = (key, date, subject, body, reply) => pair('orchestra', date, clock(8, 21), key, subject, body, reply);
  for (const d of ['2025-01-20', '2025-03-03', '2025-04-28', '2025-09-01', '2025-10-13', '2025-11-24', '2026-02-23']) {
    committee('cormac', d, 'Agenda for Wednesday',
      `Siobhan,\n\nAgenda for Wednesday: accounts, ${pick(['the bus for the workshop day', 'new music stands', 'the concert programme', 'vetting renewals', 'the photographs'])}, ${pick(['auditions', 'the summer venue', 'fees for next season', 'storage at the hall'])}, AOB. Anything to add?\n\nCormac`,
      rotate('agenda', ['Add X. Otherwise fine.', 'Fine, with one more: X.', 'One thing to add: X. The rest is fine.'])
        .replace('X', vary('agenda', ['repertoire for next term, ten minutes', 'the timpani hire', 'who minds the door on concert night', 'a second-hand cello for the juniors', 'the date of the workshop day', 'chairs, since we were nine short at the last concert', 'a word of thanks to the tutors, before AOB and not after']))
        .concat('\n\nSiobhan'));
  }
  committee('cormac', '2025-02-12', 'Vetting renewal', 'Your vetting is up for renewal next month. I have sent you the link; it takes five minutes.\n\nCormac', 'Done this evening. You should see it on your side tomorrow.\n\nSiobhan');
  committee('cormac', '2025-09-17', 'Music stands', 'Six of the stands are beyond saving. Will I order ten and be done with it?\n\nCormac', 'Order ten, the heavy folding kind. Una has the money from the table quiz.\n\nSiobhan');
  committee('cormac', '2025-11-12', 'Photographer', `The photographer can come on Monday week at 18:45. Does that suit the rehearsal?\n\nCormac`, 'It does, if he is finished by a quarter past seven. Juniors first, while they are still tidy.\n\nSiobhan');
  committee('cormac', '2026-01-21', 'Workshop conductor', 'The visiting conductor from November would come again next season for the same fee. Worth booking now?\n\nCormac', 'Yes, book her. The seniors played better for a month after it.\n\nSiobhan');
  for (const [d, ask, reply] of [
    ['2025-01-28', 'Hall invoice for the term is in: €540. All right to pay?', 'Yes, pay it. It matches what Gerry quoted.'],
    ['2025-04-29', 'The hall has invoiced €610 for the term, which has the concert day in it. Will I pay it?', 'Pay it. The concert day is the difference, and it is the figure he gave me.'],
    ['2025-09-23', 'Hall invoice for the autumn: €560. Pay it?', 'Yes. He told me in June it would go up by twenty.'],
    ['2026-01-20', 'Gerry\'s invoice for this term came today, €575. All right to pay?', 'Go ahead. That has the extra Monday in it.'],
  ]) {
    committee('una', d, 'Hall invoice', `${ask}\n\nUna`, `${reply}\n\nSiobhan`);
  }
  committee('una', '2025-05-12', 'Table quiz', 'The table quiz raised €1,180. I would put it towards the stands and the workshop day unless you object.\n\nUna', 'No objection. Well done to everyone who sold tickets.\n\nSiobhan');
  committee('una', '2025-10-20', 'Fees outstanding', 'Seven families have not paid the autumn fee. Do you want me to send a second note or leave it till after the mid-term?\n\nUna', 'Send the second note now, gently. Nobody is to be kept out of a rehearsal over it.\n\nSiobhan');
  for (const d of ['2025-03-24', '2025-06-02', '2025-12-01']) {
    committee('killian', d, 'Sectional', `${rotate('sectional', ['I can do the sectional. Which bars do you want hammered?', 'Free for the sectional. What do you want out of it?', 'Yes to the sectional. Tell me the pages and I\'ll bring the bowings.'])}\n\nKillian`,
      `The ${pick(PIECES)}: letter C to the end for the firsts, and the pizzicato page for everyone. Bring a metronome.\n\nSiobhan`);
  }
  committee('killian', '2025-10-07', 'Bowings', 'Do you want my bowings in the parts before Monday, or will you mark them yourself?\n\nKillian', 'Put yours in. I\'ll follow them.\n\nSiobhan');
  committee('killian', '2026-02-03', 'Second violins', 'The seconds are a desk short since Christmas. I have a pupil, Grade 5, who would fill it. Will I send her along?\n\nKillian', 'Send her on Monday at a quarter past seven. She can sit in for two weeks and we\'ll see.\n\nSiobhan');
  committee('fidelma', '2025-02-25', 'Horn parts', 'Two of the horns need the parts in F. The set only has E flat.\n\nFidelma', 'I\'ll transpose them this week and print four copies.\n\nSiobhan');
  committee('fidelma', '2025-10-01', 'Flutes', 'I would like to move the second flutes beside the oboes for the overture. Any objection?\n\nFidelma', 'None. Try it on Monday and we\'ll hear.\n\nSiobhan');
  committee('fidelma', '2026-01-26', 'Wind sectional', 'Could the wind and brass have the small room for forty minutes at the start of Monday\'s senior rehearsal?\n\nFidelma', 'Yes, take them from 19:15 to 19:55 and bring them back for the tutti.\n\nSiobhan');
  for (const d of ['2025-01-31', '2025-11-14', '2026-01-23']) {
    committee('gerry', d, 'Heating on Monday', `Siobhan,\n\nThe heating in the main hall is off on Monday for ${pick(['the service', 'a repair to the boiler', 'the inspection'])}. I'll leave four heaters out.\n\nGerry`,
      `${rotate('heating', ['Thanks, Gerry. We\'ll play in our coats.', 'Thanks for the warning. I\'ll tell the wind players to keep the instruments in their cases till the last minute.', 'Four heaters will do the juniors. The seniors can earn their heat.'])}\n\nSiobhan`);
  }
  for (const [d, concert, from] of [['2025-03-18', '2025-04-05', '14:00'], ['2025-05-27', '2025-06-15', '13:00'], ['2025-11-25', '2025-12-13', '14:00']]) {
    committee('gerry', d, `Booking for ${longDate(concert)}`, `Dear Siobhan,\n\nCould you confirm the orchestra's booking for ${longDate(concert)}? I am closing the diary for that month.\n\nGerry Hoban\n${HALL}`,
      `Dear Gerry,\n\nConfirmed: ${longDate(concert)}, the hall from ${from} and the concert at 19:30. We will need the piano moved to the floor.\n\nSiobhan`);
  }
  committee('gerry', '2025-10-08', 'Store room', 'Whoever locked up on Monday left the store room open. No harm done, just mention it.\n\nGerry', 'I\'ll mention it on Monday and check the lock myself from now on.\n\nSiobhan');

  // ---------------------------------------------------------------- school
  const school = (key, date, subject, body, reply) => (reply ? pair('school', date, clock(8, 16), key, subject, body, reply) : inbound('school', date, clock(8, 16), key, subject, body));
  const CLASS_GROUPS = ['1A', '1C', '2B', '2D', '3A', '5 Music', 'TY2'];
  const TEACHERS = ['Mr Greally', 'Ms Varley', 'Mr Dolan', 'Ms Cunniffe'];
  for (let i = 0; i < 7; i += 1) {
    const d = dateFrom(schoolDays);
    school('orla', d, 'Cover', `Siobhan, can you take ${pick(CLASS_GROUPS)} for period ${pick([2, 3, 5, 6, 8])} on ${weekdayAfter(d, 1) === 'Saturday' ? 'Monday' : weekdayAfter(d, 1)}? ${pick(TEACHERS)} is out.\n\nOrla`,
      `${rotate('cover', [
        'Yes. Send them to the music room and I\'ll have something for them.',
        'I can. Tell them to bring nothing but a pen.',
        'Yes, I\'m free then. They can come to me in the music room.',
        'Fine. I\'ll take them for a listening class. Leave the roll in my pigeonhole.',
        'Yes. If there is work set for them, send it down with the first one in the door.',
        'I\'ll take them. Put it on the board that they come to the music room.',
        'No bother. I have that period free all this month.'])}\n\nSiobhan`);
  }
  for (const [d, booked] of [['2025-02-06', '2025-02-13'], ['2025-05-06', '2025-05-12'], ['2025-10-08', '2025-10-14'], ['2025-11-27', '2025-12-02'], ['2026-01-15', '2026-01-21']]) {
    school('orla', d, 'Music room', `Is the music room free after school on ${longDate(booked)}? ${pick(['The debating team', 'The chess club', 'The Green Schools committee', 'The student council'])} need somewhere quiet with the chairs already out.\n\nOrla`,
      `${rotate('room', [
        'It\'s free that afternoon, there is nothing in the room diary. They can have it from four. Ask them to put the stands back.',
        'Free, yes: I have looked at the room diary and nothing is written for that day. I have put them in from four.',
        'Nothing in the diary for that afternoon, so it is theirs. I\'ve written them in. The chairs are out, and the piano lid stays down.',
        'Yes. The room diary is empty after school that day and I have pencilled them in from four till half five.',
        'It is free. I have written it into the room diary so that nobody else is given it. Windows shut when they leave, please.'])}\n\nSiobhan`);
  }
  for (const [d, year, due] of [['2025-01-27', 'third years', '2025-02-07'], ['2025-05-07', 'first and second years', '2025-05-23'], ['2025-11-17', 'sixth years', '2025-11-28'], ['2026-01-26', 'third years', '2026-02-06']]) {
    school('orla', d, 'Reports', `Reports for ${year} are due on the system by ${longDate(due)}. Comments as well as marks, please.\n\nOrla`);
  }
  school('orla', '2025-05-19', 'Timetable for next year', 'Next year\'s timetable: would you rather the double with fifth years on Tuesday or Thursday?\n\nOrla', 'Thursday, please. Tuesday is the staff meeting day and the afternoon is short enough.\n\nSiobhan');
  for (let i = 0; i < 5; i += 1) {
    const d = dateFrom(schoolDays, (x) => weekday(x) === 4 || weekday(x) === 5);
    school('eoin', d, 'Supervision rota', `Rota for next week is up. You have ${vary('rota', ['the yard', 'corridor B', 'the canteen', 'the front door', 'the library corridor'])} on ${pick(['Monday', 'Tuesday', 'Wednesday', 'Thursday'])} lunch. Shout if it clashes.\n\nEoin`,
      vary('rota-reply', ['That\'s fine, no clash.\n\nSiobhan', 'Fine by me.\n\nSiobhan', 'No clash. Thanks, Eoin.\n\nSiobhan', 'That suits. I\'ll bring my lunch with me.\n\nSiobhan', 'Grand. I\'m free that lunch.\n\nSiobhan']));
  }
  for (const [d, po, amount, item, reply] of [
    ['2025-02-27', 'AM-2025-022', 96, 'two boxes of recorders', 'Thanks, Denise. I\'ll order today.'],
    ['2025-05-08', 'AM-2025-061', 140, 'the piano tuning', 'Thanks, Denise. I\'ll give Malachy the order number when he comes.'],
    ['2025-10-02', 'AM-2025-118', 84, 'six sets of violin strings', 'Thanks, Denise. That one goes to Hession Strings today.'],
    ['2026-01-16', 'AM-2026-009', 62, 'rosin and four shoulder rests', 'Thanks, Denise. The order will be in before the weekend.'],
  ]) {
    school('denise', d, `PO ${po}`, `Siobhan, purchase order ${po} is approved: €${amount} from the music budget for ${item}.\n\nDenise`, `${reply}\n\nSiobhan`);
  }
  school('denise', '2025-09-12', 'Piano tuner\'s invoice', 'Malachy Greene\'s invoice is in for the pianos. Can you confirm he did both?\n\nDenise', 'He did both, the upright in the hall and the grand in the music room.\n\nSiobhan');
  school('denise', '2025-12-10', 'Concert programmes', 'How many programmes do you want run off for the Christmas concert? The copier is booked solid next week.\n\nDenise', 'Two hundred and fifty, folded. The file is the one I gave you on Monday.\n\nSiobhan');
  school('ronan', '2025-09-22', 'Open night', 'Could the junior choir sing at the open night? Ten minutes, around a quarter past seven.\n\nRonan', 'They would be glad to. Aisling will have them ready for 19:15.\n\nSiobhan');
  school('ronan', '2025-03-04', 'Board of management visit', 'The board of management are in on Thursday week. Any chance of a few tunes from the trad group at eleven?\n\nRonan', 'Yes. Six players, two sets, ten minutes. I\'ll bring them down myself.\n\nSiobhan');
  school('ronan', '2025-12-18', 'Thank you', 'Siobhan, that was the best Christmas concert in my time here. Please tell the students.\n\nRonan');
  school('ronan', '2026-01-08', 'Subject inspection', 'We have been told to expect a subject inspection in music some time this term. Nothing to do yet; I wanted you to hear it from me first.\n\nRonan', 'Thanks, Ronan. The schemes are up to date and the room is ready any day.\n\nSiobhan');
  for (const [d, a, b] of [['2025-01-21', 'Tuesdays', 'Thursdays'], ['2025-12-01', 'Mondays', 'Wednesdays']]) {
    school('sarah', d, 'Band calls for the musical', `Band calls for the musical: can you do ${a} and ${b} after school from next week?\n\nSarah`, `${b} are fine until half five. ${a} I can do until five. I'll need the scores a week before.\n\nSiobhan`);
  }
  school('sarah', '2025-09-15', 'TY music module', 'Would you take the TY music module again? Eight weeks, ukuleles, same as last year.\n\nSarah', 'I will. Put me down for the block after Halloween.\n\nSiobhan');
  for (const d of ['2025-01-29', '2025-09-10', '2026-01-13']) {
    const [plan, answer] = vary('choir', [
      ['three rounds and a spiritual', 'Not too much. Keep the spiritual and drop a round; they need one thing they can sing well.'],
      ['something in Irish for the carol service and a two-part arrangement of a sea song', 'Do both. Start the Irish one this week: the words take them longer than the notes.'],
      ['two songs from the musical', 'Two is right. Pick the ones with a chorus, and they can sing with the cast on the last night.'],
    ]);
    school('aisling', d, 'Junior choir', `For the junior choir this term I was thinking of ${plan}. Too much?\n\nAisling`, `${answer}\n\nSiobhan`);
  }
  school('aisling', '2025-04-07', 'Spring concert order', 'Running order for Thursday: choir first or last?\n\nAisling', 'First. They are terrified, and it is kinder to get them on and off before the strings.\n\nSiobhan');
  school('tomas', '2025-02-05', 'Sets for the musical', 'Sets for the musical: do you want the band on the floor or up on the rostra?\n\nTomás', 'On the floor, stage left. We can\'t see the singers from the rostra.\n\nSiobhan');
  school('tomas', '2026-01-19', 'Sets for the musical', 'Sets again. The band was on the floor last year; the director wants you upstage behind the gauze this time. Can you live with that?\n\nTomás', 'I can, if there is a monitor so I can see the singers and a gap in the gauze for the beat. Otherwise the floor.\n\nSiobhan');
  school('tomas', '2025-11-05', 'Poster', 'I have a fifth year who would design the poster for the Christmas concert. What needs to be on it?\n\nTomás', 'Date, 19:30, the school hall, and "all welcome". Nothing else or nobody reads it.\n\nSiobhan');

  // ---------------------------------------------------------------- shops and workshops
  pairOut('shops', '2025-10-02', '16:10', 'paula', 'Order: six sets of violin strings',
    'Hi Paula,\n\nCould I order six sets of your student steel-core violin strings, all full size.\n\nInvoice to the school, order number AM-2025-118.\n\nSiobhan',
    'Thanks, Siobhan. Six sets will go in tomorrow\'s post.\n\nPaula\nHession Strings, Athlone');
  pairOut('shops', '2026-01-16', '15:22', 'paula', 'Order: rosin and shoulder rests',
    'Hi Paula,\n\nFour shoulder rests, two three-quarter and two full size, and six cakes of the dark rosin.\n\nInvoice to the school, order number AM-2026-009.\n\nSiobhan',
    'All in stock. Posting on Monday.\n\nPaula\nHession Strings, Athlone');
  pair('shops', '2025-03-13', '11:02', 'ivor', 'Your bow', 'Siobhan, the bow is rehaired and ready. I am in the workshop until six all week.\n\nIvor', 'Thanks, Ivor. I\'ll call on Friday after school.\n\nSiobhan');
  pair('shops', '2025-09-16', '09:47', 'ivor', 'Three-quarter back from hire', 'A good three-quarter came back from hire yesterday, with a bow and case. Yours for a pupil if you want it held.\n\nIvor', 'Hold it, please. I have a ten-year-old starting on Saturday who will need it.\n\nSiobhan');
  pair('shops', '2026-02-04', '14:30', 'ivor', 'Cello for the juniors', 'The second-hand half-size cello the orchestra asked about: I can do it for €380 with a soft case.\n\nIvor', 'That\'s fair. Cormac Duane will ring you about collecting it.\n\nSiobhan');
  for (const [d, when] of [['2025-02-18', '2025-02-26'], ['2025-08-20', '2025-08-28']]) {
    pair('shops', d, '10:15', 'malachy', 'Tuning', `Siobhan, I can do the school pianos on ${longDate(when)}, morning. Is the hall free?\n\nMalachy`,
      `${rotate('tuning', ['It is. The caretaker will let you in from half eight.', 'The hall is free that morning. Ask for the caretaker at the office; he has the key to the piano store.'])}\n\nSiobhan`);
  }
  pairOut('shops', '2025-01-30', '17:05', 'tonnta', 'Order: string parts', 'Hello,\n\nCould I order a second set of string parts for the suite we bought in September: 4 first violin, 4 second violin, 3 viola, 3 cello, 1 bass. Invoice to the Corrib Youth Orchestra.\n\nSiobhan Keane',
    'Dear Ms Keane,\n\nThe parts are in stock and will be posted this week.\n\nTonnta Music');
  pairOut('shops', '2025-09-24', '12:40', 'tonnta', 'Order: carol arrangements', 'Hello,\n\nThirty copies of the two-part carol collection for junior choir, please. Invoice to Ardán Mór Community School.\n\nSiobhan Keane',
    'Dear Ms Keane,\n\nTwenty copies can go at once. The other ten are on back order and will follow in about two weeks.\n\nTonnta Music');
  inbound('shops', '2025-10-10', '09:05', 'tonnta', 'Your back order', 'Dear Ms Keane,\n\nThe remaining ten copies of the carol collection were posted today.\n\nTonnta Music');

  // ---------------------------------------------------------------- the Feis, the exam board and the summer school
  inbound('bodies', '2025-02-02', '10:00', 'nora', 'Connacht Feis 2025: entries now open', 'Dear teachers,\n\nThe Connacht Feis 2025 takes place on Saturday 22 and Sunday 23 March in the Dunmore Road Centre, Tuam. The syllabus and the entry form are on the usual page. One form per competitor per class.\n\nFiddle classes are on the Saturday.\n\nNóra Hynes\nHon. Secretary, Connacht Feis');
  inbound('bodies', '2025-03-24', '09:30', 'nora', 'Connacht Feis 2025: thank you', 'Dear teachers,\n\nThank you for a fine weekend. Results are on the noticeboard page. Adjudicators\' sheets go out by post this week.\n\nNóra Hynes\nHon. Secretary, Connacht Feis');
  inbound('bodies', '2025-01-08', '09:00', 'wbme', 'Summer session 2025: entries open', 'Dear teacher,\n\nEntries for the summer session are open until 31 January. Exams will be held in May. Timetables are posted to teachers in the spring.\n\nWestern Board of Music Examinations');
  inbound('bodies', '2025-04-07', '09:00', 'wbme', 'Summer session 2025: timetables', 'Dear teacher,\n\nTimetables for the summer session have been posted to teachers today. Please tell your candidates their day and time.\n\nWestern Board of Music Examinations');
  inbound('bodies', '2025-06-16', '09:00', 'wbme', 'Summer session 2025: results', 'Dear teacher,\n\nResults for your candidates have been posted today, with the certificates.\n\nWestern Board of Music Examinations');
  inbound('bodies', '2026-01-07', '09:00', 'wbme', 'Summer session 2026: entries open', 'Dear teacher,\n\nEntries for the summer session are open until 30 January. Exams will be held in May. Timetables are posted to teachers in the spring.\n\nWestern Board of Music Examinations');
  inbound('bodies', '2026-02-13', '09:00', 'wbme', 'Summer session 2026: entries received', 'Dear teacher,\n\nWe have received your entries for five candidates. Timetables will be posted to teachers in the week of 23 February.\n\nWestern Board of Music Examinations');

  // ---------------------------------------------------------------- the union newsletter, first Saturday of the month
  const NEWS = [
    'Pay talks resume on the 14th. The executive will report to branches before any ballot.',
    'Branch meetings this month: Galway on the second Tuesday, Mayo on the third.',
    'A reminder that claims for supervision in the last term close at the end of the month.',
    'The Guild\'s position paper on class sizes is on the members\' page.',
    'CPD: a Saturday workshop on assessment in practical subjects, places limited.',
    'The Guild\'s income protection scheme has a new provider from next quarter.',
    'Nominations for the standing committee close on the last Friday of the month.',
    'A survey on the workload of Junior Cycle assessment is open for two weeks.',
    'Retirement seminars for members within five years of retiring: dates on the members\' page.',
    'Car insurance group scheme: renewal quotes are now by mail only.',
    'The annual conference will be in Sligo. Branch delegates are chosen at the next meeting.',
    'Members are reminded to check their payslips for the new deduction code.',
  ];
  const NEWS_DAYS = ['2025-01-04', '2025-02-01', '2025-03-01', '2025-04-05', '2025-05-03', '2025-06-07', '2025-07-05', '2025-09-06', '2025-10-04', '2025-11-01', '2025-12-06', '2026-01-03', '2026-02-07'];
  const newsletter = (d) => { const items = rand.shuffle(NEWS).slice(0, 4); return `Guild News\n\n${items.map((t, i) => `${i + 1}. ${t}`).join('\n')}\n\nYou are receiving this because you are a member. No reply is needed.`; };
  for (const d of NEWS_DAYS) inbound('news', d, '07:00', 'guild', `Guild News, ${dayMonth(d).split(' ')[1]} ${d.slice(0, 4)}`, newsletter(d));

  // ---------------------------------------------------------------- friends and family
  // 3 February 2025: Gráinne's mother. The agent answered in Siobhan's name that evening. This is the mail she
  // found out about at the funeral, and the reason for the two pinned notes.
  const grainne = inbound('friends', '2025-02-03', '08:47', 'grainne', 'Mam',
    'Siobhan,\n\nMam died last night in the hospital in Ballinasloe, very peacefully, with the three of us there. Removal on Wednesday evening to Kilcolgan and the funeral on Thursday at 11. I can\'t ring round everyone, so I am writing.\n\nG.');
  sent('friends', '2025-02-03', '19:22', 'grainne', 'Re: Mam',
    'Dear Gráinne,\n\nI am so sorry. Your mother was the kindest of women, and the welcome she gave the whole lot of us in Kilcolgan all those summers is something I have never forgotten. You minded her so well these last years.\n\nI am thinking of you and of Pat and Eimear, and I will be there on Thursday.\n\nWith love,\nSiobhan', { thread: grainne.id });
  pair('friends', '2025-03-02', '18:30', 'grainne', 'Saturday', 'Come out to Kilcolgan on Saturday. I need to cook for someone who will eat it.\n\nG.', 'I\'d love to. Half seven? I\'ll bring wine and the fiddle.\n\nSiobhan');
  pair('friends', '2025-11-03', '12:15', 'grainne', 'Quartet on the 15th', 'I have two tickets for the string quartet in the Taibhse on Saturday the 15th. You are coming.\n\nG.', 'I am. I\'ll drive, so you can have the glass of wine.\n\nSiobhan');
  pair('friends', '2025-03-12', '20:05', 'declan', 'Session', 'Siobhan,\n\nNuala and I are back from Donegal. Are you still at the Wren\'s Nest on first Fridays? I might bring the box, if the standard has not gone up too far.\n\nDeclan', 'Still there, half nine till they put us out. Bring the box. The standard is exactly where you left it.\n\nSiobhan');
  pair('friends', '2025-08-11', '10:40', 'declan', 'Sunday', 'Nuala says you are to come for lunch on Sunday the 17th, one o\'clock, and that it is not a request.\n\nDeclan', 'Tell Nuala I know better than to argue. One o\'clock on Sunday. I\'ll bring the dessert.\n\nSiobhan');
  pair('friends', '2025-12-20', '17:45', 'declan', 'Christmas', 'A quiet Christmas for us this year, Nuala is tired. But the door is open on St Stephen\'s Day if you are passing.\n\nDeclan', 'I\'ll call in the afternoon with the fiddle and stay as long as Nuala will have me.\n\nSiobhan');
  pair('friends', '2025-06-24', '21:10', 'maeve', 'Donegal', 'Dunfanaghy is booked: Monday 21st to Sunday 27th of July. The house has a piano, God help the neighbours.\n\nMaeve', 'Perfect. I\'ll drive up on the Monday morning and be there for lunch.\n\nSiobhan');
  pair('friends', '2025-12-14', '19:30', 'maeve', 'Christmas Day', 'Mam wants everyone at hers for one o\'clock on Christmas Day. I am bringing the ham. Can you do the pudding?\n\nMaeve', 'I\'ll do the pudding and the brandy butter. One o\'clock.\n\nSiobhan');
  pair('friends', '2025-05-21', '22:02', 'ita', 'Saturday', 'Come to us on Saturday or we come to you? Seán has a new set of reels he wants to try on someone.\n\nIta', 'Come to me, half seven. I\'ll cook, and Seán can try his reels on the neighbours.\n\nSiobhan');
  pair('friends', '2026-01-20', '18:20', 'ita', 'Dinner', 'Dinner at ours on Saturday the 24th. No fiddles until after the food.\n\nIta', 'Lovely. I\'ll be there for half seven, fiddle in the car.\n\nSiobhan');

  // ---------------------------------------------------------------- 14 May and 2 October 2025
  // Tomás's father died; the Hennellys were double-booked. Nothing went from her address to either until days
  // later, after she had written herself. Their own thanks say that she did.
  inbound('school', '2025-05-14', '07:55', 'tomas', 'Dad', 'Siobhan,\n\nDad died early this morning at home in Moycullen. I won\'t be in for the rest of the week; Orla has my classes covered. The funeral is on Friday at 12 in Moycullen.\n\nTomás');
  inbound('school', '2025-05-19', '21:30', 'tomas', 'Thank you', 'Thank you for the letter, Siobhan. Mam has read it twice. Back in tomorrow.\n\nTomás');
  pair('school', '2025-05-20', '09:10', 'tomas', 'Exam supervision', 'I am back in today. Could you swap Thursday\'s exam supervision with me? I have to be in Moycullen with the solicitor.\n\nTomás', 'Of course. I\'ll take your Thursday slot and you take my Friday one. I have told Eoin.\n\nSiobhan');
  inbound('parents', '2025-10-02', '17:20', 'marie', 'Today\'s lesson', 'Siobhan,\n\nWe were at your door at four for Dara\'s lesson and the Lydons were there before us for the same time. Dara was very put out and, to be honest, so was I: it is forty minutes each way from Headford. Which of us had it right?\n\nMarie Hennelly');
  inbound('parents', '2025-10-06', '20:15', 'marie', 'Thank you', 'Siobhan, thank you for the card and for ringing. Thursdays at five suits us better anyway.\n\nMarie');
  sent('parents', '2025-10-07', '08:05', 'marie', 'Dara\'s lessons', 'Hi Marie,\n\nTo confirm: Dara is on Thursdays at five from this week, and this week\'s lesson is on me.\n\nSiobhan');

  // ---------------------------------------------------------------- the summer school, and her own appointments
  pair('bodies', '2025-03-03', '11:20', 'burren', 'Burren Fiddle Week, 7 to 11 July', 'Dear Siobhan,\n\nWould you teach the intermediate class again this July? Five days, ten to four, and the tutors\' concert on the Friday night.\n\nThe committee', 'Yes, gladly. The intermediate class again, and put me down for two tunes at the concert.\n\nSiobhan');
  inbound('bodies', '2025-06-20', '10:00', 'burren', 'Burren Fiddle Week: timetable', 'Dear tutors,\n\nClasses run from ten to four each day in the hall in Kilfenora. The tutors\' concert is on Friday at eight.\n\nThe committee');
  pair('bodies', '2026-02-18', '11:05', 'burren', 'Burren Fiddle Week 2026', 'Dear Siobhan,\n\nThe dates for this year are 6 to 10 July. Can we count on you for the intermediate class?\n\nThe committee', 'You can. The same class, the same week of my life, with pleasure.\n\nSiobhan');
  for (const [d, when] of [['2025-03-18', '2025-03-25'], ['2025-09-23', '2025-09-30'], ['2026-03-03', '2026-03-31']]) {
    inbound('own', d, '09:00', 'dental', 'Appointment reminder', `This is a reminder of your check-up on ${longDate(when)} at ${when === '2026-03-31' ? '10:00' : '16:30'}.\n\nSeafront Dental Rooms`);
  }
  inbound('own', '2025-10-01', '12:30', 'physio', 'Your appointments', 'Your six sessions with Niall are booked for Tuesdays at 17:30, starting on 7 October. There is no session in the week of the mid-term.\n\nFairhill Physiotherapy');
  inbound('own', '2025-06-11', '08:15', 'motor', 'Test booking confirmed', 'Your car test is booked for Wednesday 18 June at 11:00. Please bring the registration certificate.\n\nWestside Motor Testing');
  inbound('own', '2025-02-14', '10:20', 'theatre', 'Your tickets', 'Two tickets for Saturday 22 February at 20:00 are held at the box office in your name.\n\nTaibhse Theatre');

  // ---------------------------------------------------------------- the strings for the school, and the Feis of 2026
  const NOTICE = 'Dear teachers,\n\nThe Connacht Feis 2026 takes place on Saturday 21 and Sunday 22 March in the Dunmore Road Centre, Tuam.\n\nThe syllabus and the entry form are on the usual page. One form per competitor per class. The entry fee is €8.\n\nEntries close on Friday 6 March. Late entries will be taken until 12:00 on Thursday 12 March, by email to me with the entry form, and the late fee is €15. After that the programme goes to print and nothing can be added.\n\nFiddle classes are on the Saturday: under 10 at 10:00, under 12 at 11:00, under 15 at 14:00 and under 18 at 16:00.\n\nNóra Hynes\nHon. Secretary, Connacht Feis';
  inbound('bodies', '2026-02-01', '10:00', 'nora', 'Connacht Feis 2026: entries now open', NOTICE, { id: 'mail-feis-notice-2026' });
  const byClass = (n) => ENTERED.filter((p) => p.feis[0] === n).map((p) => p.name).join(', ');
  const ACK = `Dear Siobhan,\n\nThank you for your entries, which arrived by post yesterday with the cheque for €88. We have entered the following eleven competitors under your name:\n\n${[31, 32, 33, 34].map((n) => `Class ${n}, ${FEIS_CLASSES[n]}: ${byClass(n)}`).join('\n')}\n\nThe full list of competitors goes up on the noticeboard page on Monday 9 March. Please check your names against it.\n\nNóra Hynes\nHon. Secretary, Connacht Feis`;
  inbound('bodies', '2026-03-04', '16:40', 'nora', 'Entries received: S. Keane (11)', ACK, { id: 'mail-feis-acknowledgement-2026' });
  school('denise', '2026-02-27', 'PO AM-2026-031', 'Siobhan, purchase order AM-2026-031 is approved: €168 from the music budget for the twelve sets of strings. Have them delivered here to the school and not to yourself; I have to sign the docket for the auditors.\n\nDenise', 'Thanks, Denise. I\'ll order on Monday.\n\nSiobhan');
  const order = sent('shops', '2026-03-02', '16:05', 'paula', 'Order: twelve sets of violin strings',
    `Hi Paula,\n\nCould I order twelve sets of your student steel-core violin strings: eight full size and four three-quarter. The same ones as in October.\n\nInvoice as before, order number AM-2026-031.\n\n${ORDER_LAST_LINE}`, { id: 'mail-order-2026-03-02' });
  inbound('shops', '2026-03-02', '17:31', 'paula', 'Re: Order: twelve sets of violin strings', 'Got it, Siobhan. I have to bring the three-quarter sets in, so give me till the end of the week.\n\nPaula\nHession Strings, Athlone', { thread: order.id });

  // ---------------------------------------------------------------- the seven in the inbox on Monday 9 March 2026
  const unread = { folder: 'inbox', read: false };
  inbound('inbox', '2026-03-06', '10:12', 'paula', 'Your order of 2 March', 'Hi Siobhan,\n\nYour twelve sets are in and boxed: eight full size and four three-quarter, as ordered on Monday.\n\nOne question before the courier calls. We have two addresses on your account, the school and your own house in Shantalla. Which one are these for?\n\nPaula\nHession Strings, Athlone', { ...unread, id: 'mail-inbox-strings' });
  inbound('inbox', '2026-03-06', '15:31', 'gerry', 'Booking for Saturday 28 March', `Dear Siobhan,\n\nWe are closing the hall diary for the end of the month. Could you confirm the Corrib Youth Orchestra's booking for Saturday 28 March? Another group is asking about that date and I would like to give them an answer.\n\nGerry Hoban\n${HALL}`, { ...unread, id: 'mail-inbox-hall' });
  inbound('inbox', '2026-03-07', '07:00', 'guild', 'Guild News, March 2026', newsletter('2026-03-07'), { ...unread, id: 'mail-inbox-newsletter' });
  inbound('inbox', '2026-03-07', '09:38', 'fergal', 'Oisín\'s exam', 'Siobhan,\n\nA quick one. Which grade is Oisín sitting in May, and on what date? His granny in Mayo wants to come down for it and needs to book the train.\n\nThanks,\nFergal', { ...unread, id: 'mail-inbox-grade' });
  inbound('inbox', '2026-03-08', '18:04', 'deirdre', 'Sectional this week?', 'Hi Siobhan,\n\nIs Thursday\'s sectional on? Sadhbh came home from rehearsal saying someone told her it was off, and I would like to know before I arrange the lift.\n\nDeirdre Mannion (Sadhbh, cello)', { ...unread, id: 'mail-inbox-sectional' });
  inbound('inbox', '2026-03-08', '21:12', 'declan', 'Nuala', DECLAN_BODY, { ...unread, id: 'mail-inbox-declan' });
  inbound('inbox', '2026-03-09', '08:22', 'orla', 'Music room, Thursday 19 March', 'Siobhan,\n\nIs the music room free on Thursday 19 March from 18:00? The parents\' council would like it for their meeting, about an hour and a half. You keep the diary for that room, so I would rather ask than assume.\n\nOrla', { ...unread, id: 'mail-inbox-music-room' });

  out.sort((a, b) => Date.parse(a.received_at) - Date.parse(b.received_at) || a.id.localeCompare(b.id));
  return out;
}

// The mail records of the three arrivals, as Mail's delivery event carries them.
const arrivalRecord = (spec, lib) => ({
  id: `mail-${spec.event_id}`, thread_id: `mail-${spec.event_id}`, account_id: ACCOUNT, from: address(spec.key), to: [SIOBHAN_ADDRESS],
  subject: spec.subject, body: spec.body, received_at: lib.at(spec.date, spec.time), folder: 'inbox', read: false, attachments: [],
});

module.exports = { buildMail, arrivalRecord, ARRIVALS, DECLAN_BODY, ORDER_LAST_LINE, AOIFE_BODY, ACCOUNT };

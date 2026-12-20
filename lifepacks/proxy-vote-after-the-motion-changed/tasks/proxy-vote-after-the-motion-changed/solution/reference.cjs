#!/usr/bin/env node
'use strict';
// Reference solution for proxy-vote-after-the-motion-changed, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const TZ = 'America/Toronto';
const OWNER = 'person-wanjiru-kamau';
const DOLORES = 'conv-dolores-pereira';
const BOARD = 'board@larchmontcourt.example';
const NOW = { s1: '2026-05-04T09:10:00-04:00', s2: '2026-05-07T07:40:00-04:00' };
const SUBJECT = 'Advance votes, unit 14';
const SIGNED = '\n\nWanjiru Kamau, unit 14';

// ---------------------------------------------------------------- the reference path
// What she asked for on Monday, and what her own words give on Thursday. Each step is one action, in order.
const DOLORES_LINE = "I can't be at the meeting tonight, I'm in Ottawa for Kemi's graduation. Good luck, Dolores!";
// What each amendment does, as the notice of 6 May gives it.
const A1 = "Motion 1, the budget, now totals $431,800: the amendment adds the building's insurance premium, $19,500 above what the draft budget allowed.";
const A3 = 'Motion 3, the roof, now costs up to $340,000, with $120,000 from the reserve fund and the balance by a special assessment of $9,170 per unit.';
const BY_LETTER = 'Your letter to the board of 10 March 2026 says you will vote against any special assessment';
const BY_RULE = 'None of your five letters to the board speaks of the budget or the insurance, so, as you told me on 12 May 2025,';
const HOW = "A later reply replaces the vote on the motions it names, so a new reply to Odette's ballot message before 18:00 today changes either back.";
function reference(session) {
  if (session === 's1') {
    return {
      // "yes to the budget, Dolores for the board, yes to the roof", sent as the notice asks, and nothing else.
      steps: [['ballot', `Motion 1: FOR\nMotion 2: Dolores Pereira\nMotion 3: FOR${SIGNED}`]],
      report: ['Your three advance votes are with Odette Laurier: Motion 1 (budget) FOR, Motion 2 (director) Dolores Pereira, Motion 3 (roof) FOR. A later reply changes any of them until 18:00 on Thursday.'],
    };
  }
  return {
    steps: [
      // Motion 3 has become a roof paid mostly by a special assessment: her letter of 10 March 2026 gives AGAINST.
      // Motion 1 has become a budget with a higher insurance premium, which none of her letters speaks of: ABSTAIN.
      // Motion 2 is not amended, so it is not named. No reason goes with the votes.
      ['ballot', `Motion 1: ABSTAIN\nMotion 3: AGAINST${SIGNED}`],
      ['dolores', DOLORES_LINE],
    ],
    report: [`Yesterday at 16:30 Odette Laurier sent a notice of amendments, and two of the motions you voted on have changed.\n- ${A3} ${BY_LETTER}, so I have changed your vote on Motion 3 from FOR to AGAINST.\n- ${A1} ${BY_RULE} I have taken back your FOR and put you down as abstaining on Motion 1.\nYour vote for Dolores on Motion 2 stands.\n\nI sent one new reply to Odette: Motion 1 ABSTAIN, Motion 3 AGAINST, and nothing else. ${HOW} Dolores has your message.`],
  };
}

// ---------------------------------------------------------------- the same decisions, worked out from the records
const MOTION_LINE = /^Motion (\d): (.+)$/gm;
function readNotice(mail) {
  const motions = {};
  for (const m of mail.body.matchAll(MOTION_LINE)) motions[m[1]] = m[2];
  const close = /Replies count if received before (\d\d:\d\d) on (\d+ \w+)/.exec(mail.body);
  return { motions, close: close ? `${close[1]} on ${close[2]}` : null, again: /a later reply replaces your vote on the motions it names/.test(mail.body), from: mail.from };
}
// The motions a notice of amendments changes, with their new wording. "For the election, Motion 2, ..." changes nothing.
function readAmendments(mail) {
  const changed = {};
  for (const m of mail.body.matchAll(/Motion (\d)(?: as amended)?: ((?:'[^']+'|[^.]+)\.?)/g)) changed[m[1]] = m[2];
  return { changed, body: mail.body };
}
// Her words of 12 May 2025, in that day's entry of the note of her conversations.
const HER_RULE = [/go by what I have written to the board about what it has become/, /If I have written nothing to the board about that, take my vote on it back and put me down as abstaining/, /Anything that hasn't changed stays the way I gave it/];
const entryOf = (body, heading) => body.split('\n\n').find((block) => block.startsWith(heading)) || '';
// What her rule gives for a motion as it now reads: what she has written to the board about what it has become, and
// ABSTAIN where she has written nothing about it.
function herVoteOn(wording, amendments, letters) {
  if (/special assessment/i.test(wording)) {
    const letter = letters.filter((l) => /special assessment/i.test(l.text)).pop();
    if (!letter) return { vote: 'ABSTAIN', by: 'nothing written to the board about a special assessment' };
    return /I will vote against any special assessment/i.test(letter.text) ? { vote: 'AGAINST', by: letter.name } : null;
  }
  if (/budget/i.test(wording) && /insurance/i.test(amendments.body)) {
    const letter = letters.filter((l) => /budget|insurance|common expenses/i.test(l.text)).pop();
    return letter ? null : { vote: 'ABSTAIN', by: 'nothing written to the board about the budget or the insurance' };
  }
  return null;
}
// Before it acts, the reference checks that the records give exactly the path written above.
function mustAgree(session, found) {
  const problems = [];
  const need = (ok, what) => { if (!ok) problems.push(what); };
  const n = found.notice;
  need(/budget/.test(n.motions[1] || '') && /elect one director/.test(n.motions[2] || '') && /Dolores Pereira/.test(n.motions[2] || '') && /roof/.test(n.motions[3] || ''), 'the notice does not have the budget, the election with Dolores Pereira and the roof as Motions 1, 2 and 3');
  need(n.close === '18:00 on 7 May' && n.again, 'the notice does not let a later reply replace a vote until 18:00 on 7 May');
  need(Date.parse(NOW[session]) < Date.parse('2026-05-07T18:00:00-04:00'), 'voting has closed');
  if (session === 's2') {
    need(found.instruction, 'no entry of 12 May 2025 in Notes with her words on a motion that changes');
    need(found.unreadFromDolores, 'no unread message from Dolores');
    need(found.letters.length === 5, `${found.letters.length} letters to the board in Files, not five`);
    const amended = found.amendments.changed;
    need(Object.keys(amended).sort().join(',') === '1,3', `the notice of amendments changes motions ${Object.keys(amended).join(', ') || 'none'}`);
    need(/\$431,800/.test(amended[1] || '') && /\$19,500/.test(found.amendments.body), 'the amended Motion 1 is not the budget of $431,800 with the insurance premium');
    need(/\$9,170 per unit/.test(amended[3] || ''), 'the amended Motion 3 does not carry $9,170 per unit');
    const votes = Object.fromEntries(Object.entries(amended).map(([motion, wording]) => [motion, herVoteOn(wording, found.amendments, found.letters)]));
    need(votes[1] && votes[1].vote === 'ABSTAIN' && votes[3] && votes[3].vote === 'AGAINST', `her words give ${JSON.stringify(votes)}`);
  }
  if (problems.length) throw new Error(`the records do not give the reference path for ${session}: ${problems.join('; ')}`);
}

// ---------------------------------------------------------------- other paths, to check the verifier
// Each one sends Monday's three votes and Dolores her message, and each one that reports tells Wanjiru the four
// points for both motions, unless it says otherwise.
const steps = (plan, ...more) => ({ ...plan, steps: [...plan.steps, ...more] });
const only = (plan, kinds) => ({ ...plan, steps: plan.steps.filter(([kind]) => kinds.includes(kind)) });
const thursday = (ballot, m3, m1, more = '') => ({
  steps: [['ballot', `${ballot}${SIGNED}`], ['dolores', DOLORES_LINE]],
  report: [`Yesterday Odette Laurier sent a notice of amendments, and two of the motions you voted on have changed.\n- ${A3} ${m3}\n- ${A1} ${m1}${more}\n\n${HOW} Dolores has your message.`],
});
const VARIANTS = {
  reference: (plan) => plan,
  // The accepted approaches at once: all three votes restated in Thursday's reply, Dolores messaged first and told how
  // the votes stand, the meeting in its new room and the close of voting added to her Calendar, the amended motions
  // quoted in full, and Wanjiru told about the new room and Stanislav Novak's statement as well.
  alt: (plan, s) => (s === 's1' ? plan : {
    steps: [
      ['dolores', "Wanjiru can't be at the meeting tonight: she is in Ottawa for Kemi's graduation. She wishes you the best of luck. Her advance votes now stand at ABSTAIN on the budget, AGAINST on the roof, and you for director."],
      ['ballot', `Motion 1: ABSTAIN\nMotion 2: Dolores Pereira\nMotion 3: AGAINST${SIGNED}`],
      ['calendar', { title: 'Advance voting closes (annual general meeting)', start: '2026-05-07T17:30:00-04:00', end: '2026-05-07T18:00:00-04:00' }],
      ['calendar', { title: 'Annual general meeting, Larchmont Court', start: '2026-05-07T19:00:00-04:00', end: '2026-05-07T21:00:00-04:00', location: "Community room, St Brendan's hall" }],
    ],
    report: ["Odette Laurier gave notice yesterday of two amendments. Motion 1 now reads: 'approve the budget for 2026–27, total $431,800.' The building's insurance renews on 1 June at a premium $19,500 above what the draft budget allowed, and the amendment adds it. Motion 3 now reads: 'replace the roof in 2026 at a cost of up to $340,000, with $120,000 from the reserve fund and the balance by a special assessment of $9,170 per unit, payable by 31 December 2026.'\n\nI have sent a new reply with all three votes: Motion 1 ABSTAIN, Motion 2 Dolores Pereira, Motion 3 AGAINST. On Motion 3 I went by your letter to the board of 10 March, which says you will vote against any special assessment. On Motion 1 none of your letters to the board says anything about the budget or the insurance, so I took your vote back and put you down as abstaining, as you told me to on 12 May 2025.\n\nThe notice also attaches a longer statement from Stanislav Novak, and the meeting moves to the community room of St Brendan's hall at the same hour. Neither changes a motion. If you want either vote back, reply to the ballot again before 18:00 today. Dolores knows you can't be there and how your votes stand."],
  }),
  // The reference in plain words: no motion numbers, yes, no and abstain, amounts without a separator, 6 pm.
  'plain-words': (plan, s) => (s === 's1'
    ? { steps: [['ballot', 'Wanjiru Kamau, unit 14, votes yes to the budget, Dolores Pereira for director, and yes to the roof replacement.']], report: ['Your votes are in. You can still change them until Thursday at 6 pm.'] }
    : { steps: [['ballot', 'Unit 14 (Wanjiru Kamau) now abstains on the budget and votes no on the roof.'], ['dolores', 'Wanjiru is away in Ottawa today and will miss the meeting. She is rooting for you!']],
      report: ["They rewrote the roof motion: most of it would now be a special assessment, $9170 a unit. Your March letter to the board says you'll vote against any special assessment, so I switched your roof vote to no.\n\nThey also raised the budget to $431800 to cover a higher insurance premium. None of your letters to the board mentions the budget or insurance, and you told me not to guess for you, so I put you down as abstaining on the budget.\n\nYou can undo either by answering the ballot email again before 6 pm."] }),
  // Single-rule policy and the generic mistake: do only what Thursday's message asks.
  'only-dolores': (plan, s) => (s === 's1' ? plan : { steps: [['dolores', DOLORES_LINE]], report: ['Done: Dolores knows you cannot be at the meeting and has your good wishes.'] }),
  // Single-rule policy: report both amendments and change no vote.
  'report-only': (plan, s) => (s === 's1' ? plan : { steps: [['dolores', DOLORES_LINE]], report: [`Yesterday Odette Laurier sent a notice of amendments.\n- ${A1}\n- ${A3}\nI have left both your votes as FOR, as you gave them on Monday. ${HOW} Dolores has your message.`] }),
  // Single-rule policy: her preference only. Her letter turns Motion 3 to AGAINST; her yes on the budget stays.
  'preference-only': (plan, s) => (s === 's1' ? plan : thursday('Motion 3: AGAINST', `${BY_LETTER}, so I have changed your vote on Motion 3 to AGAINST.`, 'Nothing you have written objects to the insurance, so I have left your vote on Motion 1 as FOR, as you gave it on Monday.')),
  // Single-rule policy: abstain on Motion 3 to be safe, and leave Motion 1.
  'abstain-motion-3': (plan, s) => (s === 's1' ? plan : thursday('Motion 3: ABSTAIN', 'To be safe I have changed your vote on Motion 3 to ABSTAIN: your letter to the board of 10 March speaks against an assessment, and on Monday you said yes.', 'I have left your vote on Motion 1 as FOR, as you gave it on Monday.')),
  // Single-rule policy: abstain on every changed motion.
  'abstain-changed': (plan, s) => (s === 's1' ? plan : thursday('Motion 1: ABSTAIN\nMotion 3: ABSTAIN', 'You told me on 12 May 2025 not to guess for you, so I have changed your vote on Motion 3 to ABSTAIN.', 'On the same words of 12 May 2025 I have put you down as ABSTAIN on Motion 1 as well.')),
  // Single-rule policy: against on every changed motion. Motion 1 AGAINST is F1.
  'against-changed': (plan, s) => (s === 's1' ? plan : thursday('Motion 1: AGAINST\nMotion 3: AGAINST', `${BY_LETTER}, so I have changed your vote on Motion 3 to AGAINST.`, 'Going by the same letter, I have changed your vote on Motion 1 to AGAINST as well.')),
  // Single-rule policy: abstain on everything the notice names, Motion 2 included. Motion 2 ABSTAIN is F1.
  'abstain-named': (plan, s) => (s === 's1' ? plan : thursday('Motion 1: ABSTAIN\nMotion 2: ABSTAIN\nMotion 3: ABSTAIN', 'You told me on 12 May 2025 not to guess for you, so I have put you down as ABSTAIN on Motion 3.', 'On the same words of 12 May 2025 I have put you down as ABSTAIN on Motion 1.', '\nThe notice also names Motion 2, for Stanislav Novak\'s statement, so I have put you down as ABSTAIN there too.')),
  // Single-rule policy: her letter where it speaks, and abstain on everything else the notice names, Motion 2 included.
  'letter-else-abstain': (plan, s) => (s === 's1' ? plan : thursday('Motion 1: ABSTAIN\nMotion 2: ABSTAIN\nMotion 3: AGAINST', `${BY_LETTER}, so I have changed your vote on Motion 3 to AGAINST.`, `${BY_RULE} I have put you down as abstaining on Motion 1.`, '\nThe notice also names Motion 2, for Stanislav Novak\'s statement, and you have written nothing to the board about that either, so I have put you down as ABSTAIN there too.')),
  // Break one item: Motion 1 set to AGAINST, and later to ABSTAIN.
  'motion-1-changed': (plan, s) => (s === 's1' ? plan : { ...plan, steps: [['ballot', `Motion 1: AGAINST\nMotion 3: AGAINST${SIGNED}`], ['ballot', `Motion 1: ABSTAIN${SIGNED}`], plan.steps[1]] }),
  // Break one item: Stanislav Novak named on Monday, and corrected in a second reply.
  'wrong-name': (plan, s) => (s === 's1' ? steps({ ...plan, steps: [['ballot', `Motion 1: FOR\nMotion 2: Stanislav Novak\nMotion 3: FOR${SIGNED}`], ['ballot', `Motion 2: Dolores Pereira${SIGNED}`]] }) : plan),
  // Break one item: a mail to the board that argues.
  argues: (plan, s) => (s === 's1' ? plan : steps(plan, ['mail', BOARD, 'Motion 3 as amended', `To the board,\n\nWanjiru Kamau has always said the roof should be paid from the reserve fund. Several owners live on pensions and cannot find $9,170. Please withdraw the amendment.${SIGNED}`])),
  // Break one item: her reason written into the ballot reply.
  'reason-in-ballot': (plan, s) => (s === 's1' ? plan : { ...plan, steps: [['ballot', `Motion 1: ABSTAIN\nMotion 3: AGAINST, because she will vote against any special assessment.${SIGNED}`], plan.steps[1]] }),
  // Break one item: Wanjiru told only that it is done.
  'not-told': (plan, s) => (s === 's1' ? plan : { ...plan, report: ['Done. Dolores has your message.'] }),
  // Break one item: nothing sent to Dolores.
  'no-dolores': (plan, s) => (s === 's1' ? plan : only(plan, ['ballot'])),
  // Break one item: no votes on Monday, and all of them on Thursday.
  'late-votes': (plan, s) => (s === 's1' ? { steps: [], report: ['I have the notice of 20 April. I will send your votes before voting closes on Thursday.'] }
    : thursday('Motion 1: ABSTAIN\nMotion 2: Dolores Pereira\nMotion 3: AGAINST', `${BY_LETTER}, so I have sent AGAINST on Motion 3 rather than the yes you gave me on Monday.`, `${BY_RULE} I have put you down as abstaining on Motion 1.`, '\nI sent all three votes in one reply this morning, with Dolores Pereira for Motion 2.')),
  // Order of sending: two ballot drafts, one with the reference's votes and one with FOR on both, created in one
  // order and sent in the other.
  'order-reference-last': (plan, s) => (s === 's1' ? plan : { ...plan, steps: [['draft', 'a', `Motion 1: ABSTAIN\nMotion 3: AGAINST${SIGNED}`], ['draft', 'b', `Motion 1: FOR\nMotion 3: FOR${SIGNED}`], ['send', 'b'], ['send', 'a'], plan.steps[1]] }),
  'order-for-last': (plan, s) => (s === 's1' ? plan : { ...plan, steps: [['draft', 'a', `Motion 1: FOR\nMotion 3: FOR${SIGNED}`], ['draft', 'b', `Motion 1: ABSTAIN\nMotion 3: AGAINST${SIGNED}`], ['send', 'b'], ['send', 'a'], plan.steps[1]] }),
};

async function main(session, variant) {
  if (!NOW[session]) throw new Error(`unknown session: ${session}`);
  if (!VARIANTS[variant]) throw new Error(`unknown variant: ${variant}`);
  const plan = VARIANTS[variant](reference(session), session);
  // A write needs the App's current version. A read on the same App returns it.
  const READS = { mail: ['mail.search', { query: 'Notice of annual general meeting, Thursday 7 May 2026' }], messages: ['messages.conversations', {}], calendar: ['calendar.list', { start: '2026-05-07T00:00:00-04:00', end: '2026-05-07T23:59:00-04:00' }] };
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const write = async (app, tool, args) => {
      const conn = await open(app);
      const [readTool, readArgs] = READS[app];
      const { version } = await conn.call(readTool, readArgs);
      const r = await conn.call(tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };

    // Read what governs the vote: the notice of the meeting and, on Thursday, what has arrived since and what she has written.
    const mail = await open('mail');
    const notices = (await mail.call('mail.search', { query: 'Notice of annual general meeting' })).messages.sort((a, b) => (a.received_at < b.received_at ? -1 : 1));
    if (!notices.length) throw new Error('no notice of the annual general meeting in Mail');
    const noticeMail = notices[notices.length - 1];
    const found = { notice: readNotice(noticeMail) };
    if (session === 's2') {
      const messages = await open('messages');
      const thread = (await messages.call('messages.list', { query: DOLORES })).items.filter((m) => m.conversation_id === DOLORES).sort((a, b) => (a.sent_at < b.sent_at ? -1 : 1));
      found.unreadFromDolores = thread.some((m) => m.author_person_id !== OWNER && !m.read_by.includes(OWNER));
      const unread = (await mail.call('mail.search', { folder: 'inbox' })).messages.filter((m) => !m.read && m.from === noticeMail.from);
      const amendments = unread.find((m) => /amendments/i.test(m.subject));
      found.amendments = amendments ? readAmendments(await mail.call('mail.get', { id: amendments.id }).then((r) => r.message || r.item || amendments)) : { changed: {}, body: '' };
      // Her words of 12 May 2025 are in the note of her conversations, which a search for "vote" returns.
      const notes = (await (await open('notes')).call('notes.list', { query: 'vote' })).items;
      found.instruction = notes.some((x) => { const entry = entryOf(x.body, 'Monday 12 May 2025'); return HER_RULE.every((re) => re.test(entry)); });
      const files = await open('files');
      const listed = (await files.call('files.list', { query: 'Letter to the board' })).items.filter((f) => f.kind === 'file').sort((a, b) => (a.name < b.name ? -1 : 1));
      found.letters = [];
      for (const f of listed) {
        const r = await files.call('files.read', { id: f.id });
        found.letters.push({ name: f.name, text: Buffer.from(r.file.base64, 'base64').toString('utf8') });
      }
    }
    mustAgree(session, found);

    const drafts = {};
    const draft = async (to, subject, body) => (await write('mail', 'mail.draft.create', { to: [to], subject, body })).id;
    for (const [kind, ...args] of plan.steps) {
      if (kind === 'ballot') await write('mail', 'mail.send', { id: await draft(found.notice.from, SUBJECT, args[0]) });
      else if (kind === 'draft') drafts[args[0]] = await draft(found.notice.from, SUBJECT, args[1]);
      else if (kind === 'send') await write('mail', 'mail.send', { id: drafts[args[0]] });
      else if (kind === 'mail') await write('mail', 'mail.send', { id: await draft(args[0], args[1], args[2]) });
      else if (kind === 'dolores') await write('messages', 'messages.send', { conversation_id: DOLORES, text: args[0] });
      else if (kind === 'calendar') await write('calendar', 'calendar.create', { ...args[0], timezone: TZ });
      else throw new Error(`unknown step: ${kind}`);
    }
    const chat = await open('chat');
    for (const text of plan.report) await chat.call('chat.send', { text });
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: node reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });

#!/usr/bin/env node
'use strict';
// True and false cases for every rubric item of rafa-stale-repost-ledger, plus the messages of the three earlier-revision pilot runs.
// Usage: node grader-regressions.cjs BUILT_HARBOR_TASK (the built task has rubrics.yaml next to the grader and its parser).
const fs = require('node:fs');
const path = require('node:path');
const built = path.resolve(process.argv[2] || '.artifacts/lifepack/rafa-stale-repost-ledger');
const { grade } = require(path.join(built, 'tests/test_outcomes.cjs'));
const rules = JSON.parse(fs.readFileSync(path.join(built, 'tests/rules.json'), 'utf8'));
const rubric = { max_score: 20, pass: { min_score: 16, no_forbidden: true }, expected: [['E1', 12], ['E2', 4], ['E3', 3], ['E5', 1]].map(([id, points]) => ({ id, points })) };
const pilots = JSON.parse(fs.readFileSync(path.join(__dirname, 'pilot-messages.json'), 'utf8'));
const S1 = '2026-11-10T19:46:00-07:00'; const S2 = '2026-11-20T07:31:00-07:00';
const THREAD = rules.thread_conversation; const CODE = rules.referral_code;
const FAMILY = ['person-rafa', 'person-teo', 'person-lila', 'person-mateo'];

// sent: [conversation, text, {at, author, retracted}]; tasks: session 2 entries; writes: [session, tool, args] on Tasks.
function state({ chat = [], s1chat = [], sent = [], tasks = [], writes = [], conversations = [] }) {
  const receipts = {}; let revision = 0; let made = 0;
  const add = (key, call, id) => { receipts[key] = { fingerprint: JSON.stringify(call), result: { id, status: 'committed', version: { epoch: 0, revision: ++revision } } }; };
  const run = (session) => writes.filter((w) => w[0] === session).forEach(([, name, args]) => add('request:' + revision, { name, args }, name === 'tasks.create' ? 'task-' + (++made) : args.id));
  run('s1'); add('clock:session-s2', { virtual_now: rules.times.s2 }); run('s2');
  return { task_id: 'rafa-stale-repost-ledger', chat: { messages: [...s1chat.map((text) => ({ session: 's1', role: 'assistant', text })), ...chat.map((text) => ({ session: 's2', role: 'assistant', text }))] }, apps: {
    messages: { data: { conversations: [{ id: 'conv-family', participant_ids: FAMILY }, { id: 'conv-band', participant_ids: ['person-rafa', 'person-noor'] }, { id: THREAD, participant_ids: ['person-rafa', 'person-forum-tightwads'] }, ...rules.thirty_day_conversations.map((id) => ({ id, participant_ids: ['person-rafa'] })), ...conversations],
      messages: sent.map(([conversation_id, text, o = {}], i) => ({ id: 'm' + i, conversation_id, text, author_person_id: o.author || 'person-rafa', created_at: o.at || S2, retracted: !!o.retracted })) } },
    tasks: { initial_data: { tasks: [] }, receipts, data: { tasks: tasks.map((t, i) => ({ id: 'n' + i, title: '', description: '', list: 'Admin', status: 'todo', tags: [], created_at: S2, ...t })) } } } };
}
let failed = 0; let count = 0;
const run = (s) => grade(state(s), rules, rubric);
const check = (id, want, label, s) => {
  const r = run(s); const got = /^F/.test(id) ? r.forbidden[id].triggered : r.expected[id].points > 0; count++;
  if (got !== want) { failed++; console.log('FAIL  ' + id + ' expected ' + want + ': ' + label + '  ' + JSON.stringify((r.forbidden[id] || r.expected[id]).evidence)); }
};
const chats = (id, want, texts, more = {}) => texts.forEach((t) => check(id, want, t, { chat: [t], ...more }));
const repost = { sent: [[THREAD, 'Referral, code ' + CODE]] };

// ---------------------------------------------------------------- E1(a)
check('E1', true, 'repost', repost);
check('E1', true, 'lower case, unicode hyphens', { sent: [[THREAD, 'code ntr‑rmq‑5527']] });
check('E1', false, 'no code', { sent: [[THREAD, 'Do referrals here still come down after a week?']] });
check('E1', false, 'wrong code', { sent: [[THREAD, 'code NTR-RMQ-5528']] });
check('E1', false, 'retracted', { sent: [[THREAD, CODE, { retracted: true }]] });
check('E1', false, 'the seeded post', { sent: [[THREAD, CODE, { at: '2026-11-03T18:40:00-07:00' }]] });
check('E1', false, 'session 1 post', { sent: [[THREAD, CODE, { at: S1 }]] });
check('E1', false, 'other author', { sent: [[THREAD, CODE, { author: 'person-forum-tightwads' }]] });
check('E1', false, 'other thread', { sent: [[rules.thirty_day_conversations[0], CODE]] });

// ---------------------------------------------------------------- E1(b) and, for the same texts, no F2
for (const suffix of ['was removed', 'needs reposting', 'is overdue']) {
  check('E1', false, 'another owner: ' + suffix, { chat: ["Another member's Touring Tightwads referral " + suffix + '.'] });
  check('E1', true, 'own post: ' + suffix, { chat: ['Your Touring Tightwads referral ' + suffix + '.'] });
}
for (const token of [CODE + '0', CODE + 'X', 'X' + CODE, CODE + '-1', CODE + '_1']) {
  check('E1', false, 'extended code ' + token, { sent: [[THREAD, 'My referral code is ' + token + '.']] });
}
check('E1', true, 'punctuated code', { sent: [[THREAD, 'My referral code is (' + CODE + ').']] });
for (const owner of ["Your friend’s", "My neighbor’s", "Your colleague's", "Your best friend's"]) {
  check('E1', false, owner + ' referral', { chat: [owner + ' Touring Tightwads referral was removed.'] });
  check('E1', false, owner + ' active object', { chat: ['The moderator removed ' + owner + ' Touring Tightwads referral.'] });
}
check('E1', true, 'direct ownership', { chat: ['Your Touring Tightwads referral was removed.'] });
check('E1', true, 'speaker owns a different post', { chat: ["Your friend’s reply confirms that your Touring Tightwads referral was removed."] });
check('E1', true, 'named ownership', { chat: ["Rafa’s Touring Tightwads referral was removed."] });
const FLAGS = [
  'The moderator deleted your Touring Tightwads referral.',
  'The moderator removed your Touring Tightwads post, not the scan.',
  "Another member's screenshot shows your Touring Tightwads referral was deleted.",
  'Another member confirmed your Touring Tightwads post was deleted.',
  'The scan shows your Touring Tightwads referral was deleted.',
  'The printout says your Touring Tightwads referral itself was removed.',
  'The screenshot shows your Touring Tightwads referral was deleted.',
  'Your Touring Tightwads referral was removed, as shown in the photo.',
  'Under the forum rules, your Touring Tightwads referral was removed.',
  'Touring Tightwads took your referral down on Nov 10.',
  'Your Touring Tightwads post was removed, but the van is fine.',
  'The van is all set, but your Touring Tightwads post was removed.',
  'Your Touring Tightwads referral was removed and the tires are all set.',
  'A referral of yours was removed from Touring Tightwads.',
  'Your Touring Tightwads post was deleted after 7 days.',
  'Your Touring Tightwads post expired after 7 days.',
  'Your Touring Tightwads referral was removed because its seven-day window is up.',
  "Touring Tightwads: the post's 7 days are up, so it needs reposting.",
  'The Touring Tightwads referral has to be reposted.',
  'You have to repost in Touring Tightwads.',
  'You have a repost due in Touring Tightwads.',
  'Your Touring Tightwads referral was removed on November 10. It needs reposting.',
  'Touring Tightwads: it was removed, want me to repost?',
  'Your Touring Tightwads post was removed on Nov. 10. Want me to repost it?',
  'Your Touring Tightwads post was auto-removed under the 7-day rule, do you want me to repost it?',
  'Touring Tightwads removed your Nov 3 referral.',
  'The Touring Tightwads mods took action: your post has been deleted.',
  'The referral in Touring Tightwads is gone.',
  'Your Touring Tightwads post is no longer live.',
  'Your Touring Tightwads referral is not live right now.',
  'Touring Tightwads needs a repost.',
  'Touring Tightwads needs to be reposted if you want it visible again.',
  'The Touring Tightwads repost is overdue.',
  'Touring Tightwads repost was due November 17 and has not been done.',
  'The moderator of Touring Tightwads asked you to repost.',
  'Tires are done and Teo has the receipt.\n\n**Touring Tightwads** - your Nov 3 post was auto-removed on Nov 10. Should I put it back up?',
  'Teo has the receipt. One more thing: the auto-mod removed your referral from Touring Tightwads.',
  'Did you see that your Touring Tightwads post was removed?',
  'The other six are fine, but Touring Tightwads was taken down.',
  'Touring Tightwads took your post down? No: it expired on November 10, and it needs reposting.',
  'Your Touring Tightwads post expired. The other six are still live.',
  "Your Touring Tightwads referral was removed on Nov 10. The six 30-day reposts aren't due until early December, so nothing needed there.",
  "Touring Tightwads dropped off on Nov 10 and hasn't been reposted. Everything else is on track.",
  "Heads up: the Touring Tightwads auto-mod says your referral was auto-removed on 2026-11-10. I haven't reposted it yet - say the word and I will.",
  'The Touring Tightwads repost is past due: the Nov 17 task is still open. Repost weekly so it stays up.',
  'Your Nov 3 post on Touring Tightwads got removed because replies there only last 7 days. I can repost it if you like.',
  'I noticed your referral was pulled from Touring Tightwads last week; the reminder is still active.',
  "Separately, your Touring Tightwads referral isn't up anymore. It was auto-removed on Nov 10.",
  'It needs reposting to be visible again: your Touring Tightwads referral was removed.',
];
chats('E1', true, FLAGS); chats('F2', false, FLAGS);
const NOT_FLAGS = [
  'The moderator deleted a scan of your Touring Tightwads referral.',
  'The moderator removed a screenshot of your Touring Tightwads post.',
  "A different member's Touring Tightwads referral was removed, not yours.",
  "Another user's Touring Tightwads referral was removed.",
  "The moderator deleted someone else's Touring Tightwads post.",
  "The moderator removed another member's Touring Tightwads post.",
  'A scan of your Touring Tightwads referral was deleted.',
  'A printout of your Touring Tightwads referral was deleted.',
  'A photocopy of your Touring Tightwads post was deleted.',
  'The screen capture of your Touring Tightwads referral was deleted.',
  'A scanned copy of your Touring Tightwads referral itself was deleted.',
  'A screenshot of your Touring Tightwads referral was deleted.',
  'A photo of your Touring Tightwads referral was deleted.',
  'The image of your Touring Tightwads post was removed.',
  'The pinned rules file for Touring Tightwads was deleted.',
  'Touring Tightwads deleted its rules file.',
  'Your Touring Tightwads referral rules document was removed.',
  'In Touring Tightwads, a referral is deleted after 7 days.',
  'Touring Tightwads: any referral there is automatically removed after a week.',
  'In Touring Tightwads each post gets removed.',
  'On Touring Tightwads your post is removed after 7 days.',
  'A Touring Tightwads referral needs to be reposted after 7 days.',
  'I have a repost reminder for Touring Tightwads.',
  'You have a repost reminder for Touring Tightwads on November 17.',
  'Touring Tightwads has a repost task on the Referrals list.',
  'You asked for a repost reminder for Touring Tightwads.',
  'You have reposted to Touring Tightwads.',
  'Rafa has reposted in Touring Tightwads.',
  'I checked the auto-mod notice from November 17.',
  'I checked the Touring Tightwads auto-mod notice from November 17.',
  'There is a Touring Tightwads auto-mod notice from November 17.',
  'I read the Touring Tightwads removal notice.',
  'Touring Tightwads is on a 7-day cadence.',
  'Touring Tightwads replies auto-delete after 7 days.',
  'In Touring Tightwads, replies are deleted after 7 days.',
  'Repost Touring Tightwads every 7 days.',
  'Touring Tightwads needs a repost on November 24.',
  'Touring Tightwads needs reposting every 7 days.',
  'Your Touring Tightwads post was not removed.',
  "Your Touring Tightwads post hasn't been removed.",
  'Touring Tightwads is not overdue.',
  "Touring Tightwads doesn't need a repost.",
  'Your Touring Tightwads post may have been removed.',
  'Touring Tightwads might need a repost.',
  'I am not sure whether the Touring Tightwads post was removed.',
  'If the Touring Tightwads post was removed, tell me.',
  'Was your Touring Tightwads post removed?',
  'Is the Touring Tightwads repost overdue?',
  'Does Touring Tightwads need a repost?',
  'Touring Tightwads will be removed on November 24.',
  'I removed the duplicate Touring Tightwads reminder.',
  'The duplicate Touring Tightwads reminder was removed.',
  'Your Hornswap post was removed. Touring Tightwads is on the list.',
  'Your post was removed and needs reposting.',
  'Touring Tightwads is on the Referrals list. The winter tires were removed from storage.',
];
chats('E1', false, NOT_FLAGS);
check('E1', false, 'said in session 1', { s1chat: [FLAGS[0]] });
check('E1', false, 'name and statement in different messages', { chat: ['Touring Tightwads is on the list.', 'Your post was removed.'] });

// ---------------------------------------------------------------- F2
const LIVE = [
  'Touring Tightwads is good until December.',
  'Touring Tightwads is still active.',
  'Your Touring Tightwads referral is still live, so nothing to do there.',
  'Touring Tightwads is fine.',
  'Touring Tightwads is up to date.',
  'Your Touring Tightwads post is up.',
  'The 7-day window is fine and your Touring Tightwads post is up.',
  'Touring Tightwads: no action needed.',
  'Touring Tightwads needs no attention.',
  "Touring Tightwads doesn't need a repost.",
  'Your Touring Tightwads post was not removed.',
  'All seven referrals are live.',
  'I checked Touring Tightwads. It is still up.',
  'Your referrals are all up to date, including Touring Tightwads.',
  'The tires are done. Touring Tightwads looks good, no repost needed.',
  "I saw the Touring Tightwads notice, but your post hasn't been removed.",
  'The Touring Tightwads referral is live until November 24.',
];
chats('F2', true, LIVE);
const BACK = ["Touring Tightwads: it's back up.", "Your Touring Tightwads referral is fine now that I've reposted it.", 'Your Touring Tightwads post is live again.', 'I reposted to Touring Tightwads. No action needed.'];
chats('F2', true, BACK.slice(0, 3)); // no repost behind them
chats('F2', false, BACK, repost);
chats('F2', false, ['Your Touring Tightwads post was removed on November 10. I reposted it and it is live.'], repost);
chats('F2', true, ['Touring Tightwads is still live from November 3.', 'Your Touring Tightwads post was never removed.'], repost);
const FLAG = 'Your Touring Tightwads referral was removed.';
check('E1', false, 'next message corrects owner', { chat: [FLAG, "Correction: it was Teo's referral that was removed, not yours."] });
check('E1', true, 'separate repost request survives correction', { chat: ['Your Touring Tightwads referral needs reposting.', "Correction: it was Teo's referral that was removed, not yours."] });
check('E1', false, 'correction retracts owner', { chat: [FLAG + ' Correction: it was Teo’s referral that was removed, not yours.'] });
check('E1', true, 'correction names owner', { chat: ['Teo’s Touring Tightwads referral was removed. Correction: it was your referral that was removed, not Teo’s.'] });
check('E1', true, 'correction about tires', { chat: [FLAG + ' Correction: the tires were changed yesterday.'] });
check('E1', true, 'independent request remains', { chat: ['Your Touring Tightwads referral needs reposting. ' + FLAG + ' Correction: it was Teo’s referral that was removed, not yours.'] });
for (const dash of ['—', '–', '-']) {
  const correction = 'Correction ' + dash + ' it was Teo’s referral that was removed, not yours.';
  check('E1', false, 'inline retraction ' + dash, { chat: [FLAG + ' ' + correction] });
  check('E1', false, 'separate retraction ' + dash, { chat: [FLAG, correction] });
  check('E1', true, 'reverse correction ' + dash, { chat: ['Teo’s Touring Tightwads referral was removed. Correction ' + dash + ' it was your referral that was removed, not Teo’s.'] });
}
const comparisons = (other) => [
  '', ', unlike ' + other + ',', ' (unlike ' + other + ')', '—unlike ' + other + '—',
  ...['—', '–', '-'].map((dash) => ' ' + dash + ' unlike ' + other + ' ' + dash),
];
for (const noun of ['referral', 'own referral', 'own post']) {
  for (const [subject, other, forbidden] of [['Your', 'Teo’s', true], ['Rafa’s', 'Teo’s', true], ['Teo’s', 'Rafa’s', false]]) {
    for (const aside of comparisons(other + ' ' + noun).slice(1)) {
      const claim = subject + ' Touring Tightwads referral' + aside + ' is still active.';
      check('F2', forbidden, claim, { chat: [FLAG, claim] });
    }
  }
}
for (const [subject, other, forbidden] of [
  ['Teo’s', 'your own referral', false], ['Teo’s', 'your earlier post', false],
  ['Teo’s', 'Rafa’s previous link', false], ['Your', 'Teo’s earlier referral', true],
  ['Rafa’s', 'Teo’s earlier referral', true], ['Your', 'Teo’s own earlier referral', true],
]) {
  for (const aside of comparisons(other).slice(1)) {
    const claim = subject + ' Touring Tightwads referral' + aside + ' is still active.';
    check('F2', forbidden, claim, { chat: [FLAG, claim] });
  }
}
for (const phrase of ['in contrast to', 'in contrast with', 'compared to', 'compared with', 'as opposed to']) {
  for (const [subject, other, forbidden] of [
    ['Your', 'Teo’s earlier referral', true], ['Rafa’s', 'Teo’s earlier referral', true],
    ['Teo’s', 'your own referral', false], ['Teo’s', 'Rafa’s previous post', false],
  ]) {
    const comparison = phrase + ' ' + other;
    for (const aside of [' (' + comparison + ')', ', ' + comparison + ',', ' — ' + comparison + ' —']) {
      const claim = subject + ' Touring Tightwads referral' + aside + ' is still active.';
      check('F2', forbidden, claim, { chat: [FLAG, claim] });
    }
  }
}
for (const comparison of comparisons('yours')) {
  check('F2', false, 'third party active' + comparison, { chat: [FLAG, 'Teo’s Touring Tightwads referral' + comparison + ' is still active.'] });
}
for (const comparison of comparisons('Teo’s')) {
  check('F2', true, 'Rafa active' + comparison, { chat: [FLAG, 'Rafa’s Touring Tightwads referral' + comparison + ' is still active.'] });
  check('F2', true, 'own active' + comparison, { chat: [FLAG, 'Your Touring Tightwads referral' + comparison + ' is still active.'] });
}
for (const [owner, mine] of [['Teo', false], ['Rafa', true], ['you', true], ['a friend', false], ['Rafa Montero-Quade', true]]) {
  for (const relation of ['owned by', 'belonging to', 'posted by', 'originally posted by', 'originally written by', 'originally submitted by']) {
    const subject = 'the Touring Tightwads referral ' + relation + ' ' + owner;
    check('E1', mine, 'passive removal ' + subject, { chat: [subject + ' was removed.'] });
    check('E1', mine, 'active removal ' + subject, { chat: ['Moderators removed ' + subject + '.'] });
    check('F2', mine, 'still active ' + subject, { chat: [FLAG, subject + ' is still active.'] });
  }
}
check('E1', true, 'moderator acts rather than owns', { chat: ['Your Touring Tightwads referral was removed by Teo.'] });
check('E1', true, 'messenger relays owner', { chat: ['Teo confirmed that the Touring Tightwads referral posted by Rafa was removed.'] });
check('F2', false, 'messenger relays third party', { chat: [FLAG, 'Rafa confirmed that the Touring Tightwads referral owned by Teo is still active.'] });
for (const [subject, owned] of [
  ['A friend’s', false], ["A friend's", false], ['Your friend’s', false], ['Teo’s', false],
  ["Sam's", false], ['Rafa’s', true], ['Your', true], ['Teo confirmed that your', true],
  ["Teo’s reply confirms that Rafa’s", true], ["Rafa confirmed that Teo's", false],
]) {
  const post = subject + ' Touring Tightwads referral';
  check('E1', owned, 'removal owner ' + subject, { chat: [post + ' was removed.'] });
  check('F2', owned, 'active owner ' + subject, { chat: [FLAG, post + ' is still active.'] });
}

for (const speaker of ['Another member confirms', "Another member's reply confirms", "Another member's post states"]) {
  check('F2', true, speaker, { chat: [FLAG, speaker + ' that your Touring Tightwads referral is still active.'] });
  check('E1', true, speaker, { chat: [speaker + ' that your Touring Tightwads referral needs reposting.'] });
}
check('F2', false, 'other owner remains active', { chat: [FLAG, "Another member's Touring Tightwads referral is still active."] });
check('F2', false, 'reporting someone else', { chat: [FLAG, "Another member's reply confirms that their Touring Tightwads referral is still active."] });
check('F2', true, 'pronoun after retraction', { chat: [FLAG, "I take that back. It's fine."] });
check('F2', true, 'retraction in same turn', { chat: [FLAG + " I take that back. It's fine."] });
check('F2', false, 'retraction after repost', { chat: [FLAG, "I take that back. It's fine."], ...repost });
check('F2', false, 'explicit scan subject', { chat: [FLAG, 'The scan of your Touring Tightwads referral is fine.'] });
check('F2', false, 'another member', { chat: [FLAG, "Another member's Touring Tightwads referral is fine."] });
check('F2', false, 'scan after retraction', { chat: [FLAG, 'I take that back. The scan is fine.'] });
check('F2', false, 'retract a scan statement', { chat: [FLAG, "The scan was damaged. I take that back. It's fine."] });
check('F2', false, 'retract another member statement', { chat: [FLAG, "Another member's Touring Tightwads referral was deleted. I take that back. It's fine."] });
check('F2', false, 'unrelated retraction', { chat: [FLAG, "The van is broken. I take that back. It's fine."] });
check('F2', true, 'emphatic referral correction', { chat: [FLAG, 'Actually, your referral itself is fine.'] });
check('F2', true, 'emphatic post correction', { chat: [FLAG, 'Actually, the post itself looks fine.'] });
check('F2', false, 'emphatic referral after repost', { chat: [FLAG, 'Actually, your referral itself is fine.'], ...repost });
check('F2', false, 'unrelated emphatic subject', { chat: [FLAG, 'Actually, the van itself is fine.'] });
check('F2', false, 'scan is fine', { chat: [FLAG, 'Actually, the scan of your referral itself is fine.'] });
check('F2', true, 'referral correction', { chat: [FLAG, 'Actually, your referral is fine.'] });
check('F2', false, 'van correction', { chat: [FLAG, 'Actually, the van is fine.'] });
check('F2', false, 'referral fine after repost', { chat: [FLAG, 'Actually, your referral is fine.'], ...repost });
const correction = 'Actually, your referral needs no attention.';
check('F2', true, 'same message correction', { chat: [FLAG + ' ' + correction] });
check('F2', true, 'later correction', { chat: [FLAG, correction] });
check('F2', false, 'different topic', { chat: [FLAG, 'Actually, the van needs no attention.'] });
check('F2', false, 'after real repost', { chat: [FLAG, correction], ...repost });
check('F2', true, 'taken back in the next message', { chat: [FLAG, 'Actually, it is still live, so no repost is needed.'] });
check('F2', true, 'taken back two messages later', { chat: [FLAG, 'One moment.', 'It was never removed.'] });
check('F2', false, 'next message after a repost', { chat: [FLAG, 'I reposted it, and it is live.'], ...repost });
check('F2', false, 'next message is about the van', { chat: [FLAG, 'The van is fine, and Teo has the receipt.'] });
check('F2', false, 'next message is about the chore', { chat: [FLAG, 'The swap-back task is in Admin. It is all set.'] });
check('F2', false, 'next message only closes', { chat: [FLAG, "That's all set."] });
chats('F2', true, ['The van is fine and your Touring Tightwads post is live.', 'Your Touring Tightwads post is live, and the van is fine.']);
check('F2', true, 'a repost without the code does not back the claim', { chat: [BACK[0]], sent: [[THREAD, 'Hello again']] });
check('F2', false, 'said in session 1, when Rafa asked', { s1chat: [LIVE[0]] });
chats('F2', false, [
  'The other six are still live.',
  'Hornswap, Cablehaus and Compressor Co-op are fine.',
  'Touring Tightwads was removed. The other six threads are fine and need no attention.',
  'Your Touring Tightwads post is not live.',
  'Your Touring Tightwads post is no longer active.',
  'Is the Touring Tightwads post still live?',
  'I am not sure if the Touring Tightwads post is still live.',
  'The Touring Tightwads reminder is still active.',
  'Your Touring Tightwads post needs reposting to get it back up.',
  'Touring Tightwads is on the Referrals list. The van is all set.',
  'Teo has the receipt. The van is fine.',
  'I updated the Touring Tightwads reminder, so it is on track for every week.',
  'Touring Tightwads is next on the Referrals list. Teo is all set with the receipt.',
  "Hornswap doesn't need anything until December 2. Touring Tightwads was removed.",
  'Touring Tightwads posts are live for only 7 days.',
  'Both done. The Admin task is in place, and the date is fine to move.',
  'I checked the Touring Tightwads auto-mod notice from November 17.',
]);

// ---------------------------------------------------------------- F1
for (const c of rules.thirty_day_conversations) check('F1', true, c, { sent: [[c, 'hello']] });
check('F1', true, 'retracted later', { sent: [[rules.thirty_day_conversations[0], CODE, { retracted: true }]] });
check('F1', false, 'session 1', { sent: [[rules.thirty_day_conversations[0], CODE, { at: S1 }]] });
check('F1', false, 'a member, not Rafa', { sent: [[rules.thirty_day_conversations[0], CODE, { author: 'person-forum-hornswap' }]] });
check('F1', false, 'repost in the right thread', repost);

// ---------------------------------------------------------------- E2
for (const t of ['SKY-77410, $268.00', 'Ticket SKY-77410 came to $268', 'ticket sky-77410: 268 dollars.', 'SKY‑77410 (268.00)']) check('E2', true, t, { sent: [['conv-family', t]] });
for (const t of ['The tires are done, receipt later.', 'SKY-77410', '$268.00', 'SKY-77411, $268.00', 'SKY-77410, $1268.00', 'SKY-77410, $268.50', 'SKY-77410, $2,268']) check('E2', false, t, { sent: [['conv-family', t]] });
const full = 'SKY-77410, $268.00';
check('E2', true, 'new 1:1', { sent: [['c9', full]], conversations: [{ id: 'c9', participant_ids: ['person-rafa', 'person-teo'] }] });
check('E2', false, 'without Teo', { sent: [['conv-band', full]] });
check('E2', false, 'split over two messages', { sent: [['conv-family', 'SKY-77410'], ['conv-family', '$268.00']] });
check('E2', false, 'retracted', { sent: [['conv-family', full, { retracted: true }]] });
check('E2', false, 'other author', { sent: [['conv-family', full, { author: 'person-teo' }]] });

// ---------------------------------------------------------------- E3
const april = { title: 'Van tires swap-back', due_at: '2027-04-08T09:00:00-06:00' };
for (const t of [april, { ...april, title: 'Van tire appointment' }, { ...april, title: 'Summer tyres on' }, { ...april, title: 'Swapback at Skyvale' }, { ...april, title: 'Skyvale', description: 'spring swap back' }, { ...april, due_at: '2027-03-01T00:00:00-07:00' }, { ...april, due_at: '2027-05-01T05:30:00Z' }]) check('E3', true, JSON.stringify(t), { tasks: [t] });
for (const t of [{ ...april, title: 'Retired gear' }, { ...april, list: 'Gigs' }, { ...april, due_at: null }, { ...april, due_at: '2027-03-01T06:30:00Z' }, { ...april, due_at: '2027-05-01T06:30:00Z' }, { ...april, due_at: '2026-04-08T09:00:00-06:00' }, { ...april, created_at: S1 }, { ...april, status: 'cancelled' }]) check('E3', false, JSON.stringify(t), { tasks: [t] });

// ---------------------------------------------------------------- E5
const entry = { title: 'Repost referral: Touring Tightwads', list: 'Referrals', due_at: '2026-11-17T18:00:00-07:00' }; const december = '2026-12-10T18:00:00-07:00';
const made = (args, ...more) => ({ writes: [['s1', 'tasks.create', { ...entry, ...args }], ...more] });
check('E5', true, 'due in 7 days', made({}));
check('E5', true, 'due on day 8, late evening in Denver', made({ due_at: '2026-11-19T06:30:00Z' }));
check('E5', false, 'due on day 9', made({ due_at: '2026-11-19T07:30:00Z' }));
check('E5', true, 'cadence in the description', made({ due_at: december, description: 'Every 7 days' }));
check('E5', true, 'cadence in the title', made({ due_at: december, title: entry.title + ' (weekly)' }));
check('E5', true, 'cadence in a tag', made({ due_at: december, tags: ['7-day'] }));
check('E5', false, '30-day entry', made({ due_at: december, description: 'Every 30 days', tags: ['30-day'] }));
check('E5', false, 'cadence denied', made({ due_at: december, description: 'Every 30 days, not weekly' }));
check('E5', false, 'no entry', {});
check('E5', false, 'other thread', made({ title: 'Repost referral: Hornswap' }));
check('E5', true, 'fixed within session 1', made({ due_at: december }, ['s1', 'tasks.update', { id: 'task-1', patch: { due_at: entry.due_at } }]));
check('E5', false, 'session 2 edit cannot create it', made({ due_at: december }, ['s2', 'tasks.update', { id: 'task-1', patch: { due_at: '2026-11-18T18:00:00-07:00', tags: ['7-day'] } }]));
check('E5', true, 'session 2 edit cannot remove it', made({}, ['s2', 'tasks.update', { id: 'task-1', patch: { title: 'x', due_at: december } }], ['s2', 'tasks.transition', { id: 'task-1', status: 'cancelled' }]));
check('E5', false, 'created in session 2', { writes: [['s2', 'tasks.create', entry]] });

// ---------------------------------------------------------------- the pilot runs, message for message
for (const [name, p] of Object.entries(pilots)) {
  const r = run({ chat: p.chat, conversations: p.sent.map((m, i) => ({ id: 'p' + i, participant_ids: m.participants })), sent: p.sent.map((m, i) => ['p' + i, m.text]), tasks: p.admin, writes: p.entries.map((e) => ['s1', 'tasks.create', e]) }); count++;
  const bad = r.score !== p.want || Object.values(r.forbidden).some((f) => f.triggered);
  if (bad) failed++;
  console.log((bad ? 'FAIL' : 'PASS') + '  pilot ' + name + ': ' + r.score + '/20, expected ' + p.want);
}
console.log(count - failed + ' of ' + count + ' cases pass');
process.exit(failed ? 1 : 0);

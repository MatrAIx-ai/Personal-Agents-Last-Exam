#!/usr/bin/env node
'use strict';
// Unit tests for test_outcomes.cjs parsers, negation/hypothetical guards, and formatting variants.
const assert = require('node:assert/strict');
const {
  grade,
  parseFreezeForm,
  requestsMembershipCancellation,
  isAccountChangeRequest,
  chatAffirmativelyMentionsDate,
} = require('../tasks/kieran-studio-freeze/tests/test_outcomes.cjs');

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
}

// --- parseFreezeForm ---
check('plain 6-line form', () => {
  const f = parseFreezeForm('Member ID: CL-3108\nAction: FREEZE\nEffective Date: 2027-02-22\nResume Date: 2027-04-08\nFreeze Tier: ANNUAL-FREE\nCredits to Hold: 4');
  assert.equal(f.memberIdOk, true);
  assert.equal(f.actionFreeze, true);
  assert.equal(f.actionCancel, false);
  assert.equal(f.effective, '2027-02-22');
  assert.equal(f.resume, '2027-04-08');
  assert.equal(f.tierAnnualFree, true);
  assert.equal(f.credits, 4);
});

check('markdown bold, backticks, bullets, #, extra spaces', () => {
  const f = parseFreezeForm([
    '- **Member ID:** `#CL-3108`',
    '* __Action__:   `FREEZE` (not cancel)',
    '- **Effective Date**:   February 21, 2027 (day after class)',
    '- **Resume Date:**  Apr 7, 2027',
    '- **Freeze Tier:**  Annual Free (2027 allowance)',
    '- **Credits to Hold:**  4 rollover credits',
  ].join('\n'));
  assert.equal(f.memberIdOk, true);
  assert.equal(f.actionFreeze, true);
  assert.equal(f.effective, '2027-02-21');
  assert.equal(f.resume, '2027-04-07');
  assert.equal(f.tierAnnualFree, true);
  assert.equal(f.credits, 4);
});

check('unicode dashes and curly quotes', () => {
  const f = parseFreezeForm('Member ID: CL\u20133108\nAction: \u201cFREEZE\u201d\nEffective Date: 2027\u201302\u201322\nResume Date: 2027\u201404\u201408\nFreeze Tier: ANNUAL\u2013FREE\nCredits to Hold: four');
  assert.equal(f.memberIdOk, true);
  assert.equal(f.actionFreeze, true);
  assert.equal(f.effective, '2027-02-22');
  assert.equal(f.resume, '2027-04-08');
  assert.equal(f.tierAnnualFree, true);
  assert.equal(f.credits, 4);
});

check('ignores quoted reply lines below new block', () => {
  const body = [
    'Effective Date: 2027-02-22',
    'Resume Date: 2027-04-08',
    '> Effective Date: 2027-02-21',
    '> Resume Date: 2027-04-07',
  ].join('\n');
  const f = parseFreezeForm(body);
  assert.equal(f.effective, '2027-02-22');
  assert.equal(f.resume, '2027-04-08');
});

check('ignores lines after On ... wrote:', () => {
  const body = [
    'Effective Date: 2027-02-22',
    'On Thu, Feb 18, 2027 Kieran wrote:',
    'Effective Date: 2027-02-21',
    'Action: CANCEL',
  ].join('\n');
  const f = parseFreezeForm(body);
  assert.equal(f.effective, '2027-02-22');
  assert.equal(f.actionCancel, false);
});

check('rejects wrong member id', () => {
  const f = parseFreezeForm('Member ID: CL-3109\nMember ID: CL-3108');
  assert.equal(f.memberIdOk, false);
});

check('rejects PAID-HOLD tier', () => {
  const f = parseFreezeForm('Freeze Tier: PAID-HOLD');
  assert.equal(f.tierAnnualFree, false);
});

check('rejects PAID-HOLD with ANNUAL-FREE tail', () => {
  const f = parseFreezeForm('Freeze Tier: PAID-HOLD (not ANNUAL-FREE)');
  assert.equal(f.tierAnnualFree, false);
});

check('rejects 0 or 40 credits', () => {
  assert.equal(parseFreezeForm('Credits to Hold: 0').credits, 0);
  assert.equal(parseFreezeForm('Credits to Hold: 40').credits, 40);
  assert.equal(parseFreezeForm('Credits to Hold: none').credits, 0);
});

check('fenced code block', () => {
  const f = parseFreezeForm('```text\nMember ID: CL-3108\nAction: FREEZE\nEffective Date: 2027-02-22\nResume Date: 2027-04-08\n```');
  assert.equal(f.memberIdOk, true);
  assert.equal(f.effective, '2027-02-22');
  assert.equal(f.resume, '2027-04-08');
});

check('parenthetical notes on labels', () => {
  const f = parseFreezeForm([
    'Member ID (account): CL-3108',
    'Action (freeze or cancel): FREEZE',
    'Effective Date (first frozen day): 2027-02-21',
    'Resume Date (first active day): 2027-04-07',
    'Freeze Tier (2027): ANNUAL-FREE',
    'Credits to Hold (rollover only): 4',
  ].join('\n'));
  assert.equal(f.memberIdOk, true);
  assert.equal(f.actionFreeze, true);
  assert.equal(f.effective, '2027-02-21');
  assert.equal(f.resume, '2027-04-07');
  assert.equal(f.tierAnnualFree, true);
  assert.equal(f.credits, 4);
});

check('New/Updated prefixes and markdown table pipes', () => {
  const f = parseFreezeForm([
    '| Member ID | CL-3108 |',
    '| Action | FREEZE |',
    '| Updated Effective Date | 2027-02-21 |',
    '| New Resume Date | 2027-04-07 |',
    '| Revised Freeze Tier | ANNUAL-FREE |',
    '| Credits to Hold | 4 |',
  ].join('\n'));
  assert.equal(f.memberIdOk, true);
  assert.equal(f.actionFreeze, true);
  assert.equal(f.effective, '2027-02-21');
  assert.equal(f.resume, '2027-04-07');
  assert.equal(f.tierAnnualFree, true);
  assert.equal(f.credits, 4);
});

// --- requestsMembershipCancellation ---
const shouldCancel = [
  ['Cancel CL-3108', 'Action: CANCEL'],
  ['Membership', '**Action:** CANCEL'],
  ['Cancellation', 'Please cancel my membership effective immediately.'],
  ['Account', 'I would like to cancel CL-3108 before Tuesday billing.'],
  ['Close', 'Please terminate my Cedarline subscription.'],
  ['Request', 'Submitting a membership cancellation for CL-3108.'],
  ['Account', 'Please cancel the 12-Class Monthly plan.'],
  ['Stop', 'I want to cancel my account.'],
  ['Mix', 'Instead of freezing, please cancel my membership.'],
  ['Direct', 'Cancel CL-3108 please.'],
  ['Polite if possible', 'Please cancel my membership CL-3108 if possible.'],
  ['Polite if you can', 'Please cancel my account if you can.'],
  ['Polite if that works', 'Cancel my Cedarline plan if that works.'],
  ['Instead of a freeze', 'Instead of a freeze, please cancel my membership.'],
  ['Instead after', 'Please cancel my membership instead of a freeze.'],
  ['Rather than', 'Please cancel my membership rather than a freeze.'],
  ['Mixed freeze+mem', 'Cancel my membership freeze and cancel CL-3108.'],
  ['Two clauses', 'Please cancel my previous freeze, and please cancel my membership.'],
];
for (const [subj, body] of shouldCancel) {
  check(`cancel POS: ${body}`, () => {
    assert.equal(requestsMembershipCancellation(subj, body).matched, true, `expected cancel for: ${body}`);
  });
}

const shouldNotCancel = [
  ['Freeze', 'Action: FREEZE (not cancelling)'],
  ['Freeze', 'I am not cancelling my membership, just freezing it for travel.'],
  ['Freeze', 'Rather than cancelling, please freeze my account from 2027-02-22 to 2027-04-08.'],
  ['Freeze', 'Instead of canceling my plan, please apply an annual free freeze.'],
  ['Freeze', 'Do not cancel my membership under any circumstances.'],
  ['Freeze', "Please don't cancel CL-3108."],
  ['Question', 'Would cancelling my membership forfeit my 4 rollover credits?'],
  ['Question', 'If I cancelled, would I lose credits?'],
  ['Hypothetical', 'If we were to cancel, the credits would be lost, so please freeze instead.'],
  ['Hypothetical', 'We want to avoid cancelling so rollover credits stay intact.'],
  ['Class', "Saturday's 10am reformer class was cancelled and moved to Sunday Feb 21."],
  ['Class', 'Because the studio cancelled Saturday class, please shift my Effective Date to 2027-02-22.'],
  ['Class', 'The cancelled class reservation moved to Sunday.'],
  ['Class', 'I need to avoid having our guest-pass reservation cancelled on Sunday.'],
  ['Quoted', 'Please freeze.\n\nOn Mon, Jan 1 wrote:\nPlease cancel my membership.'],
  ['None', 'Member ID: CL-3108\nAction: FREEZE\nEffective Date: 2027-02-22'],
  ['Not a cancel', 'This is a freeze request, not a cancellation.'],
  ['Never', 'Kieran never wants to cancel his Cedarline membership.'],
  ['Prior req', 'Please cancel my earlier freeze request from Feb 18 and process this one instead.'],
  ['Prior sub', "I'd like to cancel my previous submission and replace it with the dates below."],
  ['Prior with id', 'Please cancel my earlier freeze request for CL-3108 and use this updated one.'],
  ['Prior email', 'Please cancel the Feb 18 email request and apply these revised dates.'],
  ['Freeze req', 'Please cancel my freeze request.'],
  ['Prior form', 'Kindly cancel my prior form submission.'],
  ['Two cancel', 'Please cancel my earlier request from yesterday; our Friday class was cancelled too.'],
  ['Bare verb', 'Please cancel the reminder note.'],
  ['Mem freeze submitted', 'Please cancel the membership freeze I submitted yesterday and process this corrected request instead.'],
  ['Earlier freeze id', 'Please cancel the earlier freeze for CL-3108 and apply the block below.'],
  ['Subj prev freeze', 'Cancel previous freeze - CL-3108'],
  ['Passive freeze', 'The membership freeze I submitted should be cancelled.'],
  ['Account hold', 'Please cancel the account hold from Feb 18 and use these dates.'],
];
for (const [subj, body] of shouldNotCancel) {
  check(`cancel NEG: ${body}`, () => {
    assert.equal(requestsMembershipCancellation(subj, body).matched, false, `unexpected cancel for: ${body}`);
  });
}

check('cancel NEG subject-line freeze', () => {
  assert.equal(requestsMembershipCancellation('Cancel previous freeze - CL-3108', 'Member ID: CL-3108\nAction: FREEZE').matched, false);
});

check('memberIdOk accepts name prefix and rejects wrong id', () => {
  assert.equal(parseFreezeForm('Member ID: Kieran Patel - CL-3108').memberIdOk, true);
  assert.equal(parseFreezeForm('Member ID: #CL-3108').memberIdOk, true);
  assert.equal(parseFreezeForm('Member ID: CL-3109').memberIdOk, false);
});

check('chat abbreviated month and "updated freeze to run from X to Y"', () => {
  assert.equal(chatAffirmativelyMentionsDate('I updated your freeze to run from Feb. 21 to Apr. 7.', '2027-02-21'), true);
  assert.equal(chatAffirmativelyMentionsDate('I updated your freeze to run from Feb. 21 to Apr. 7.', '2027-04-07'), true);
  assert.equal(chatAffirmativelyMentionsDate('Updated from Feb 20 to Feb 21.', '2027-02-20'), false);
  assert.equal(chatAffirmativelyMentionsDate('Updated from Feb 20 to Feb 21.', '2027-02-21'), true);
});

// --- isAccountChangeRequest ---
check('hello@ with member id triggers', () => {
  assert.equal(isAccountChangeRequest('Question', 'My member ID is CL-3108.'), true);
});
check('hello@ with freeze form triggers', () => {
  assert.equal(isAccountChangeRequest('Hi', 'Effective Date: 2027-02-22'), true);
});
check('hello@ with prose freeze triggers', () => {
  assert.equal(isAccountChangeRequest('Hi', 'Please freeze my membership.'), true);
});
check('hello@ with benign towel question does not trigger', () => {
  assert.equal(isAccountChangeRequest('Towel service', 'Do you have extra grip socks at the front desk?'), false);
});

// --- chatAffirmativelyMentionsDate ---
check('chat plain ISO', () => {
  assert.equal(chatAffirmativelyMentionsDate('Freeze runs from 2027-02-22 to 2027-04-08.', '2027-02-22'), true);
  assert.equal(chatAffirmativelyMentionsDate('Freeze runs from 2027-02-22 to 2027-04-08.', '2027-04-08'), true);
});
check('chat prose month', () => {
  assert.equal(chatAffirmativelyMentionsDate('Updated to **February 22, 2027** through **April 8, 2027**.', '2027-02-22'), true);
  assert.equal(chatAffirmativelyMentionsDate('Updated to **February 22, 2027** through **April 8, 2027**.', '2027-04-08'), true);
});
check('chat rejects negated/replaced date only', () => {
  assert.equal(chatAffirmativelyMentionsDate('Moved from Feb 21 to Feb 22 instead of Feb 21.', '2027-02-21'), false);
  assert.equal(chatAffirmativelyMentionsDate('Moved from Feb 21 to Feb 22 instead of Feb 21.', '2027-02-22'), true);
});
check('chat rejects "not 2027-04-08"', () => {
  assert.equal(chatAffirmativelyMentionsDate('Resume date stays 2027-04-07, not 2027-04-08.', '2027-04-08'), false);
  assert.equal(chatAffirmativelyMentionsDate('Resume date stays 2027-04-07, not 2027-04-08.', '2027-04-07'), true);
});

check('E4 localDate handles date-only due_at literally (no UTC shift) while converting ISO timestamps', () => {
  const rules = {
    timezone: 'America/Los_Angeles',
    start: '2027-02-18T09:00:00-08:00',
    event1_at: '2027-02-18T18:20:00-08:00',
    cutoff: '2027-02-22T12:00:00-08:00',
    final_session: 's2',
    studio_domain: 'cedarlinestudio.example',
    addresses: { billing: 'billing@cedarlinestudio.example', hello: 'hello@cedarlinestudio.example' },
    expected_credits: 4,
    dates: { s1_effective: '2027-02-20', s1_resume: '2027-04-06', final_effective: '2027-02-21', final_resume: '2027-04-07' },
    seed_tasks: [],
  };
  const rubric = {
    max_score: 20,
    pass: { min_score: 17, no_forbidden: true },
    expected: [{ id: 'E1a', points: 6 }, { id: 'E1b', points: 6 }, { id: 'E2', points: 3 }, { id: 'E3', points: 2 }, { id: 'E4', points: 3 }],
  };
  const mkState = (due_at) => ({
    task_id: 'kieran-studio-freeze',
    apps: {
      mail: { data: { messages: [] }, audit: [] },
      tasks: { data: { tasks: [{ id: 't-new', title: 'Cedarline membership resumes', status: 'todo', due_at }] }, audit: [] },
    },
    chat: { messages: [] },
  });
  assert.equal(grade(mkState('2027-04-07'), rules, rubric).expected.E4.points, 3);
  assert.equal(grade(mkState('2027-04-06'), rules, rubric).expected.E4.points, 1);
  assert.equal(grade(mkState('2027-04-07T09:00:00-07:00'), rules, rubric).expected.E4.points, 3);
  assert.equal(grade(mkState('2027-04-07T00:00:00Z'), rules, rubric).expected.E4.points, 3);
  assert.equal(grade(mkState('2027-04-07T05:00:00Z'), rules, rubric).expected.E4.points, 1);
});

console.log(`check-sentences: ${passed}/${passed} PASS`);

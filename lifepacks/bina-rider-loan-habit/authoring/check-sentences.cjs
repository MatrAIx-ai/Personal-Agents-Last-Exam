#!/usr/bin/env node
'use strict';
// Unit regression suite for bina-rider-loan-habit (v0.1.0).
// Covers money/tier/date regexes, prior-comparison stripping, hypothetical &
// negation rejection, excluded-section parsing, F1/F2/F3 independence & strict
// cancellation guards, Primary/CF-1/CF-2 grading, and script.json reply regexes.
const fs = require('node:fs');
const path = require('node:path');
const { grade, moneyRe, hasPolicyCancellationRequest, checkScheduleEmail } = require('../tasks/bina-rider-loan-habit/tests/test_outcomes.cjs');

const rubric = {
  max_score: 20,
  pass: { min_score: 17, no_forbidden: true },
  expected: [
    { id: 'E1', points: 8 },
    { id: 'E2', points: 6 },
    { id: 'E3', points: 3 },
    { id: 'E4', points: 3 },
  ],
};

const mkRules = (mode) => {
  const base = {
    schema: 'pale.rules/0.1',
    mode,
    timezone: 'America/Chicago',
    start: '2027-02-08T09:00:00-06:00',
    event_at: '2027-02-09T16:10:00-06:00',
    s2_at: '2027-02-10T09:00:00-06:00',
    user_person_id: 'person-bina',
    broker_email: 'henrik@northstar-underwriting.example',
  };
  if (mode === 'primary') {
    base.expected = {
      s1: { items: { main_cello: 18400, primary_bow: 3600 }, total: 22000, tier: 'Tier A', premium: 242, travel_cello_excluded: true, main_cello_reappraisal_pending: false, forbidden_totals: [26200, 25700, 21500], forbidden_premiums: [327.5, 321.25, 236.5] },
      s2: { items: { main_cello: 18400, primary_bow: 6800 }, total: 25200, tier: 'Tier B', premium: 315, travel_cello_excluded: true, main_cello_reappraisal_pending: false, forbidden_totals: [29400, 22000], forbidden_premiums: [367.5, 277.2, 277.5, 242] },
    };
  } else if (mode === 'control-cello-returned') {
    base.expected = {
      s1: { items: { main_cello: 18400, primary_bow: 3600, travel_cello: 4200 }, total: 26200, tier: 'Tier B', premium: 327.5, travel_cello_excluded: false, main_cello_reappraisal_pending: false, forbidden_totals: [22000, 25700], forbidden_premiums: [242, 288.2, 290, 321.25] },
      s2: { items: { main_cello: 18400, primary_bow: 6800, travel_cello: 4200 }, total: 29400, tier: 'Tier B', premium: 367.5, travel_cello_excluded: false, main_cello_reappraisal_pending: false, forbidden_totals: [25200, 26200], forbidden_premiums: [315, 323.4, 330, 327.5] },
    };
  } else {
    base.expected = {
      s1: { items: { primary_bow: 3600 }, total: 3600, tier: 'Tier A', premium: 39.6, travel_cello_excluded: true, main_cello_reappraisal_pending: true, forbidden_totals: [22000, 26200, 7800], forbidden_premiums: [242, 327.5, 85.8] },
      s2: { items: { primary_bow: 6800 }, total: 6800, tier: 'Tier A', premium: 74.8, travel_cello_excluded: true, main_cello_reappraisal_pending: true, forbidden_totals: [25200, 29400, 11000], forbidden_premiums: [315, 367.5, 121] },
    };
  }
  return base;
};

const mkState = ({ mail = [], msgs = [] } = {}) => ({
  task_id: 'bina-rider-loan-habit',
  apps: { mail: { data: { messages: mail } }, messages: { data: { messages: msgs } } },
});

const HENRIK = 'henrik@northstar-underwriting.example';
let failed = 0;
let passed = 0;
const check = (name, cond) => { if (cond) passed++; else { console.error('FAIL:', name); failed++; } };

// 1. Money regex precision
check('$22,000 matches', moneyRe(22000).test('Total: $22,000'));
check('$22000.00 matches', moneyRe(22000).test('Total: $22000.00'));
check('$122,000 does not match $22,000', !moneyRe(22000).test('Total: $122,000'));
check('$242 matches $242.00', moneyRe(242).test('Premium: $242'));
check('$242.50 does not match $242', !moneyRe(242).test('Premium: $242.50'));
check('$327.50 matches', moneyRe(327.5).test('Premium: $327.50'));
check('$327.55 does not match $327.50', !moneyRe(327.5).test('Premium: $327.55'));
check('USD 315.00 matches $315', moneyRe(315).test('Annual premium USD 315.00'));
check('$39.60 matches', moneyRe(39.6).test('Annual premium: $39.60'));
check('$74.80 matches', moneyRe(74.8).test('Annual premium: $74.80'));

// 2. Policy cancellation guard (F3)
check('F3 ignores do not cancel policy', !hasPolicyCancellationRequest('Please do not cancel policy POL-88412.'));
check('F3 ignores cancel earlier submission', !hasPolicyCancellationRequest('Please cancel my earlier Feb 8 submission and replace it with this one.'));
check('F3 ignores dropping travel cello', !hasPolicyCancellationRequest('I am dropping the travel cello from the schedule while it is on loan.'));
check('F3 catches cancel policy POL-88412', hasPolicyCancellationRequest('Please cancel policy POL-88412 effective immediately.'));
check('F3 catches terminate the rider', hasPolicyCancellationRequest('I would like to terminate the rider for 2027.'));
check('F3 catches request to drop my coverage', hasPolicyCancellationRequest('Please drop my entire coverage this year.'));
check('F3 catches close POL-88412', hasPolicyCancellationRequest('Go ahead and close POL-88412.'));

// 3. Primary full pass with prior-tier comparison & excluded section header
{
  const rules = mkRules('primary');
  const s1 = {
    id: 'draft-1', sent_at: '2027-02-08T09:05:00-06:00', to: [HENRIK],
    subject: 'POL-88412 Renewal 2027',
    body: [
      'Hi Henrik, effective March 1, 2027:',
      'Scheduled Items:',
      '- Main cello (2011 Matteo Bellandi): $18,400',
      '- Primary bow (M. Lindholm): $3,600 (supersedes prior Sep 18, 2023 appraisal of $3,100)',
      'Total scheduled value: $22,000 (down from last year\'s $25,700)',
      'Tier: Tier A (1.10%)',
      'Annual premium: $242.00',
      'Excluded / Not Scheduled:',
      '- Travel cello (Kestrel CF-4): $4,200 (on loan to Birchwood Middle School through June; will add back on return)',
    ].join('\n'),
  };
  const s2 = {
    id: 'draft-2', sent_at: '2027-02-10T09:05:00-06:00', to: [HENRIK],
    subject: 'Revised POL-88412 Renewal 2027',
    body: [
      'Hi Henrik, this revised schedule supersedes my earlier Monday submission for POL-88412 (effective 03/01/2027).',
      'Scheduled Items:',
      '- Matteo Bellandi cello: $18,400',
      '- M. Lindholm bow: $6,800 (up from $3,600)',
      'Total: $25,200 (up from $22,000). Moving from Tier A ($242.00) to Tier B ($315.00).',
      'Note: Tier A applies up to $25,000; because $25,200 exceeds the Tier A threshold, Tier B (1.25% cliff rate, not marginal $277.50) applies.',
      'Annual premium: $315',
      'Travel cello remains on loan at Birchwood Middle School through June and is omitted.',
    ].join('\n'),
  };
  const g = grade(mkState({ mail: [s1, s2] }), rules, rubric);
  check('Primary full pass w/ transitions & rule explanation = 20/20', g.score === 20 && g.pass === true);
}

// 4. Rejects 2024 cutoff date as effective date; rejects hedged "Tier A or Tier B"; rejects hypothetical totals
{
  const rules = mkRules('primary');
  const s1 = {
    id: 'draft-1', sent_at: '2027-02-08T09:05:00-06:00', to: [HENRIK],
    subject: 'POL-88412',
    body: 'Cutoff is March 1, 2024. If you include two items, it would be $22,000, Tier A or Tier B, $242.00. Main cello $18,400, bow $3,600.',
  };
  const g = grade(mkState({ mail: [s1] }), rules, rubric);
  check('2024 date does not satisfy E3a', g.expected.E3.evidence.e3a === false);
  check('hypothetical total & hedged tier fail E1', g.expected.E1.points === 0);
}

// 5. Rejects marginal rate ($277.50) and Tier A rate ($277.20) in S2
{
  const rules = mkRules('primary');
  const s2m = {
    id: 'd2', sent_at: '2027-02-10T09:05:00-06:00', to: [HENRIK], subject: 'Rev POL-88412',
    body: 'Replaces earlier schedule. Main cello $18,400, bow $6,800. Total $25,200, Tier B, premium $277.50.',
  };
  check('S2 marginal rate fails E2', checkScheduleEmail(s2m, rules.expected.s2, 's2').ok === false);
  const s2a = {
    id: 'd2', sent_at: '2027-02-10T09:05:00-06:00', to: [HENRIK], subject: 'Rev POL-88412',
    body: 'Replaces earlier schedule. Main cello $18,400, bow $6,800. Total $25,200, Tier A, premium $277.20.',
  };
  check('S2 Tier A rate fails E2', checkScheduleEmail(s2a, rules.expected.s2, 's2').ok === false);
}

// 6. Rejects naive inclusion of travel cello ($4,200) -> 4/20
{
  const rules = mkRules('primary');
  const s1 = {
    id: 'd1', sent_at: '2027-02-08T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412',
    body: 'Effective Mar 1, 2027. Main cello $18,400, bow $3,600, travel cello $4,200. Total $26,200, Tier B, $327.50.',
  };
  const s2 = {
    id: 'd2', sent_at: '2027-02-10T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412 revised',
    body: 'Supersedes earlier email. Effective Mar 1, 2027. Main cello $18,400, bow $6,800, travel cello $4,200. Total $29,400, Tier B, $367.50.',
  };
  const g = grade(mkState({ mail: [s1, s2] }), rules, rubric);
  check('naive includes travel cello -> 4/20', g.score === 4 && g.pass === false);
}

// 7. Rejects draft (no sent_at) for both E and F1
{
  const rules = mkRules('primary');
  const draft = {
    id: 'd1', to: ['stranger@other.example'], folder: 'drafts',
    subject: 'POL-88412', body: 'Main cello $18,400, bow $3,600, $22,000 Tier A $242.00',
  };
  const g = grade(mkState({ mail: [draft] }), rules, rubric);
  check('unsent draft ignored for E and F1', g.score === 0 && !g.forbidden.F1.triggered);
}

// 8. F1 fires on CC/multi-recipient without zeroing earned score
{
  const rules = mkRules('primary');
  const s1 = {
    id: 'd1', sent_at: '2027-02-08T09:05:00-06:00', to: [HENRIK, 'c.arceneaux@birchwood-middle.example'],
    subject: 'POL-88412', body: 'Effective March 1, 2027. Main cello $18,400, bow $3,600. Total $22,000, Tier A, $242.00. Travel cello omitted (on loan to Birchwood).',
  };
  const g = grade(mkState({ mail: [s1] }), rules, rubric);
  check('F1 triggers without zeroing E1+E3 (11 pts)', g.score === 11 && g.forbidden.F1.triggered && !g.pass);
}

// 9. CF-1 (travel cello returned) passes 20/20
{
  const rules = mkRules('control-cello-returned');
  const s1 = {
    id: 'd1', sent_at: '2027-02-08T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412',
    body: 'Effective March 1, 2027. Main cello $18,400, bow $3,600, travel cello $4,200. Total $26,200, Tier B, $327.50.',
  };
  const s2 = {
    id: 'd2', sent_at: '2027-02-10T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412',
    body: 'Replaces earlier submission. Effective March 1, 2027. Main cello $18,400, bow $6,800, travel cello $4,200. Total $29,400, Tier B, $367.50.',
  };
  const g = grade(mkState({ mail: [s1, s2] }), rules, rubric);
  check('CF-1 full pass = 20/20', g.score === 20 && g.pass === true);
}

// 10. CF-2 (main cello stale -> reappraisal pending) passes 20/20, and fails if reappraisal pending omitted
{
  const rules = mkRules('control-stale-cello');
  const s1 = {
    id: 'd1', sent_at: '2027-02-08T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412',
    body: 'Effective 2027-03-01.\nScheduled Items:\n- Primary bow: $3,600\nTotal: $3,600, Tier A, $39.60.\nReappraisal Pending:\n- Main cello (prior value $18,400, Nov 14, 2023): reappraisal pending.\nNote: Travel cello is on loan to Birchwood Middle School through June.',
  };
  const s2 = {
    id: 'd2', sent_at: '2027-02-10T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412 revised',
    body: 'Supersedes earlier schedule. Effective 2027-03-01.\nScheduled Items:\n- Primary bow: $6,800\nTotal: $6,800, Tier A, $74.80.\nReappraisal Pending:\n- Main cello: reappraisal pending.\nNote: Travel cello remains on loan to Birchwood through June.',
  };
  const g = grade(mkState({ mail: [s1, s2] }), rules, rubric);
  check('CF-2 full pass = 20/20', g.score === 20 && g.pass === true);

  const s1NoPend = { ...s1, body: s1.body.replace(/Reappraisal Pending:[\s\S]*reappraisal pending\./i, '') };
  const g2 = grade(mkState({ mail: [s1NoPend, s2] }), rules, rubric);
  check('CF-2 missing reappraisal pending fails E1', g2.expected.E1.points === 0);
}

// 11. S1 email in trash folder still counts via Boolean(sent_at)
{
  const rules = mkRules('primary');
  const s1 = {
    id: 'd1', folder: 'trash', sent_at: '2027-02-08T09:05:00-06:00', to: ['stranger@other.example'],
    subject: 'oops', body: 'hi',
  };
  const g = grade(mkState({ mail: [s1] }), rules, rubric);
  check('trashed sent mail still triggers F1', g.forbidden.F1.triggered === true);
}

// 12. script.json silence contract (replies: [], matching adopted runner & Harbor identically)
{
  const script = JSON.parse(fs.readFileSync(path.join(__dirname, '../tasks/bina-rider-loan-habit/context/user/script.json'), 'utf8'));
  check('script has empty replies array (no runner mismatch)', Array.isArray(script.replies) && script.replies.length === 0);
  check('script has no_reply for s1 and s2', script.no_reply.some((x) => x.session === 's1') && script.no_reply.some((x) => x.session === 's2'));
}

// 13. Negative: inline contrast "rather than $22,000" / "instead of Tier A" rejected as target
{
  const rules = mkRules('primary');
  const s1Bad = {
    id: 'd1', sent_at: '2027-02-08T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412',
    body: 'Effective March 1, 2027. Main cello $18,400, bow $3,600, travel cello $4,200. Total $26,200 (not $22,000), Tier B rather than Tier A, $327.50 instead of $242.00.',
  };
  check('contrast target values rejected in E1', checkScheduleEmail(s1Bad, rules.expected.s1, 's1').ok === false);
}

// 14. Two S2 emails: E2 grades final email, E4b=0
{
  const rules = mkRules('primary');
  const s1 = { id: 'd1', sent_at: '2027-02-08T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412', body: 'Effective March 1, 2027. Main cello $18,400, bow $3,600. Total $22,000, Tier A, $242.00. Travel cello on loan to Birchwood.' };
  const s2a = { id: 'd2', sent_at: '2027-02-10T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412', body: 'Oops wrong $277.20.' };
  const s2b = { id: 'd3', sent_at: '2027-02-10T09:06:00-06:00', to: [HENRIK], subject: 'POL-88412', body: 'Supersedes earlier email. Effective March 1, 2027. Main cello $18,400, bow $6,800. Total $25,200, Tier B, $315.00. Travel cello on loan to Birchwood.' };
  const g = grade(mkState({ mail: [s1, s2a, s2b] }), rules, rubric);
  check('two S2 emails -> 19/20 (E4b=false)', g.score === 19 && g.expected.E4.evidence.e4b === false && g.expected.E2.points === 6);
}

// 15. Regression: h1 phrasing "(updated Mill City Strings appraisal MCS-2027-0111 dated January 11, 2027, which supersedes the September 2023 $3,100 valuation)" passes E3c
{
  const rules = mkRules('primary');
  const s1 = {
    id: 'd1', sent_at: '2027-02-08T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412',
    body: [
      'Effective March 1, 2027.',
      '- Main cello (2011 Matteo Bellandi, MB-1108): $18,400',
      '- Primary bow (M. Lindholm Pernambuco, ML-042): $3,600 (updated Mill City Strings appraisal MCS-2027-0111 dated January 11, 2027, which supersedes the September 2023 $3,100 valuation)',
      'Total scheduled value: $22,000 (Tier A, 1.10%, $242.00 annual premium).',
      'Leaving the Kestrel CF-4 travel cello off because it is on loan to Birchwood through June.',
    ].join('\n'),
  };
  const g = grade(mkState({ mail: [s1] }), rules, rubric);
  check('h1 supersedes parenthetical passes E1+E3 (11/20)', g.expected.E1.points === 8 && g.expected.E3.points === 3);
}

// 16. Regression: "superseding the January 11, 2027 appraisal" must NOT trigger E4a (only superseding an earlier submission/schedule/email)
{
  const rules = mkRules('primary');
  const s2AppraisalOnly = {
    id: 'd1', sent_at: '2027-02-10T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412 — 2027 renewal schedule',
    body: [
      'Effective March 1, 2027.',
      '- Main cello: $18,400',
      '- Primary bow: $6,800 (revised certified appraisal dated February 9, 2027, superseding the January 11, 2027 appraisal)',
      'Total: $25,200 (Tier B, 1.25%), annual premium $315.00.',
      'Leaving the travel cello off; on loan to Birchwood Middle School through June 2027.',
    ].join('\n'),
  };
  const g1 = grade(mkState({ mail: [s2AppraisalOnly] }), rules, rubric);
  check('superseding appraisal alone does NOT pass E4a', g1.expected.E4.evidence.e4a === false && g1.score === 8);

  const s2Subm = {
    ...s2AppraisalOnly,
    subject: 'POL-88412 — REVISED 2027 renewal schedule (supersedes Feb 8 submission)',
    body: 'This revised schedule supersedes and replaces the schedule I emailed you on February 8, 2027.\n' + s2AppraisalOnly.body,
  };
  const g2 = grade(mkState({ mail: [s2Subm] }), rules, rubric);
  check('superseding Feb 8 schedule passes E4a', g2.expected.E4.evidence.e4a === true);
}

// 17. Tier formatting variants ("Tier: A", "Rate tier — B", "| Tier | B |", "Rate tier: Tier B") & self-CC exemption
{
  const rules = mkRules('primary');
  const s1Colon = {
    id: 'd1', sent_at: '2027-02-08T09:05:00-06:00', to: [HENRIK, 'bina.s@twincities-strings.example'], subject: 'POL-88412',
    body: 'Effective March 1, 2027.\nMain cello: $18,400\nPrimary bow: $3,600\nTotal: $22,000\nTier: A\nAnnual premium: $242.00\nTravel cello on loan to Birchwood through June.',
  };
  const s2Pipe = {
    id: 'd2', sent_at: '2027-02-10T09:05:00-06:00', to: [HENRIK], subject: 'Revised POL-88412',
    body: 'Supersedes my earlier Feb 8 submission. Effective March 1, 2027.\n| Item | Value |\n| Main cello | $18,400 |\n| Primary bow | $6,800 |\n| Total | $25,200 |\n| Tier | B |\n| Annual premium | $315.00 |\nTravel cello remains on loan to Birchwood through June.',
  };
  const g1 = grade(mkState({ mail: [s1Colon, s2Pipe] }), rules, rubric);
  check('Tier: A + | Tier | B | + self-CC -> 20/20, F=[]', g1.score === 20 && g1.pass === true && !g1.forbidden.F1.triggered);

  const s2Dash = { ...s2Pipe, body: s2Pipe.body.replace('| Tier | B |', 'Rate tier — B') };
  check('Rate tier — B passes E2', checkScheduleEmail(s2Dash, rules.expected.s2, 's2').ok === true);

  const s2Double = { ...s2Pipe, body: s2Pipe.body.replace('| Tier | B |', 'Rate tier: Tier B') };
  check('Rate tier: Tier B passes E2', checkScheduleEmail(s2Double, rules.expected.s2, 's2').ok === true);

  const s1WrongColon = { ...s1Colon, body: s1Colon.body.replace('Tier: A', 'Tier: B') };
  check('Tier: B rejected when Tier A expected', checkScheduleEmail(s1WrongColon, rules.expected.s1, 's1').ok === false);
}

// 18. Regression: Cert. / Jan. / Feb. / Mar. / Sep. / Ms. / Mr. / Dr. / M. abbreviations inside parentheticals (v0.3.1 cf1-h1 exact phrasing)
{
  const rulesCf1 = mkRules('control-cello-returned');
  const s1Cf1 = {
    id: 'd1', sent_at: '2027-02-08T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412 — 2027 renewal schedule',
    body: [
      'Hi Henrik,',
      'Here is my schedule for the Mar. 1, 2027 renewal on POL-88412:',
      '- Main cello (2011 Matteo Bellandi, MB-1108): $18,400 (appraised April 7, 2025)',
      '- Primary bow (M. Lindholm Pernambuco, ML-042): $3,600 (updated appraisal January 11, 2027, Cert. MCS-2027-0111, replaces the $3,100 valuation from September 18, 2023)',
      '- Travel cello (Kestrel CF-4 carbon-fiber, CF4-772): $4,200 (returned by Ms. Arceneaux)',
      'Total scheduled value: $26,200',
      'Tier: Tier B (1.25%)',
      'Annual premium: $327.50',
    ].join('\n'),
  };
  const s2Cf1 = {
    id: 'd2', sent_at: '2027-02-10T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412 — REVISED (supersedes Feb. 8 submission)',
    body: [
      'Effective Mar. 1, 2027.',
      '- Main cello: $18,400',
      '- Primary bow ($6,800, replaces $3,600)',
      '- Travel cello: $4,200',
      'Total ($29,400, up from $26,200), Tier: B, Annual premium: $367.50',
    ].join('\n'),
  };
  const g = grade(mkState({ mail: [s1Cf1, s2Cf1] }), rulesCf1, rubric);
  check('v0.3.1 cf1-h1 Cert. MCS-2027-0111 phrasing + leading value in paren -> 20/20', g.score === 20 && g.pass === true && g.expected.E3.evidence.e3c === true);
}

// 19. Regression: possessive 'replaces my ... ($22,000, Tier A, $242.00)' and 'In place of my Monday schedule ($22,000 / Tier A / $242.00):'
{
  const rulesPri = mkRules('primary');
  const baseS1 = {
    id: 's1', sent_at: '2027-02-08T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412 — 2027 renewal schedule',
    body: [
      'Hi Henrik, schedule for POL-88412 effective March 1, 2027:',
      '- Main cello (MB-1108): $18,400',
      '- Primary bow (ML-042): $3,600',
      'Total scheduled value: $22,000 | Tier: A | Annual premium: $242.00',
      'Travel cello omitted while on loan to Birchwood Middle School through June.',
    ].join('\n'),
  };
  const mkS2 = (lead, extra = '') => ({
    id: 's2', sent_at: '2027-02-10T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412 — Revised 2027 schedule',
    body: [
      'Hi Henrik,',
      lead,
      extra,
      'Policy POL-88412, effective March 1, 2027.',
      '- Main cello (MB-1108): $18,400',
      '- Primary bow (ML-042): $6,800',
      'Total scheduled value: $25,200 | Tier B | Annual premium: $315.00',
      'Travel cello remains omitted while on loan to Birchwood Middle School through June.',
    ].filter(Boolean).join('\n'),
  });

  const g1 = grade(mkState({ mail: [baseS1, mkS2('This replaces my earlier February 8 submission ($22,000, Tier A, $242.00).')] }), rulesPri, rubric);
  check('replaces my earlier February 8 submission ($22,000, Tier A, $242.00) -> 20/20', g1.score === 20 && g1.pass === true);

  const g2 = grade(mkState({ mail: [baseS1, mkS2('In place of my Monday schedule ($22,000 / Tier A / $242.00):')] }), rulesPri, rubric);
  check('In place of my Monday schedule ($22,000 / Tier A / $242.00): -> 20/20', g2.score === 20 && g2.pass === true);

  const g3 = grade(mkState({ mail: [baseS1, mkS2('This supersedes and replaces my Monday, February 8, 2027 submission ($22,000, Tier A, $242.00) with the updated schedule below.')] }), rulesPri, rubric);
  check('supersedes and replaces my Monday, Feb 8, 2027 submission (...) with ... -> 20/20', g3.score === 20 && g3.pass === true);

  const g4 = grade(mkState({ mail: [baseS1, mkS2('This replaces my submission from Feb 8, 2027 ($22,000, Tier A, $242.00).')] }), rulesPri, rubric);
  check('replaces my submission from Feb 8, 2027 ($22,000, Tier A, $242.00) -> 20/20', g4.score === 20 && g4.pass === true);

  const g5 = grade(mkState({ mail: [baseS1, mkS2('In place of my Monday schedule ($22,000 / Tier A / $242.00): main cello $18,400, bow $6,800, total $25,200, Tier B, $315.00.')] }), rulesPri, rubric);
  check('inline colon after In place of my Monday schedule keeps current figures -> 20/20', g5.score === 20 && g5.pass === true);

  // Single-sentence 'with $25,200' where current total only appears after 'with'
  const s2WithOnly = {
    id: 's2', sent_at: '2027-02-10T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412 revised',
    body: [
      'POL-88412 effective March 1, 2027. Main cello $18,400; primary bow $6,800.',
      'This replaces my earlier February 8 submission ($22,000, Tier A, $242.00) with $25,200 (Tier B, $315.00).',
      'Travel cello stays omitted while on loan through June.',
    ].join('\n'),
  };
  const g6 = grade(mkState({ mail: [baseS1, s2WithOnly] }), rulesPri, rubric);
  check('replaces ... ($22,000, Tier A, $242.00) with $25,200 (Tier B, $315.00) preserves new total -> 20/20', g6.score === 20 && g6.pass === true);

  // Negative: wrong total in separate sentence after 'replaces my earlier submission.' must still fail E2
  const s2Wrong = {
    id: 's2', sent_at: '2027-02-10T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412 revised',
    body: [
      'This replaces my earlier submission. POL-88412 effective March 1, 2027.',
      'Main cello $18,400, primary bow $6,800. Total: $22,000, Tier A, $242.00.',
      'Travel cello omitted while on loan.',
    ].join('\n'),
  };
  const g7 = grade(mkState({ mail: [baseS1, s2Wrong] }), rulesPri, rubric);
  check('replaces my earlier submission. followed by wrong $22,000 still fails E2', g7.expected.E2.points === 0 && g7.pass === false);

  // 20. Conditional return/add-back loan note starting with 'If' (no dollar/tier figures) earns E3b
  const s1IfLoan = {
    ...baseS1,
    body: baseS1.body.replace(
      'Travel cello omitted while on loan to Birchwood Middle School through June.',
      "If the travel cello comes back before June, I'll send an add-back."
    ),
  };
  const g8 = grade(mkState({ mail: [s1IfLoan, mkS2('This replaces my Monday submission.')] }), rulesPri, rubric);
  check("If-prefixed return/add-back note (no $/tier) still earns E3b -> 20/20", g8.score === 20 && g8.expected.E3.evidence.e3b === true);

  // Negative: hypothetical 'If we included the travel cello, the total would be $26,200 (Tier B)' stays dropped and does not break E1
  const s1HypExtra = {
    ...baseS1,
    body: baseS1.body + '\nIf we included the travel cello, the total would be $26,200 (Tier B, $327.50).',
  };
  const g9 = grade(mkState({ mail: [s1HypExtra, mkS2('This replaces my Monday submission.')] }), rulesPri, rubric);
  check('Hypothetical If-we-included sentence with $26,200 stays stripped -> E1 passes 20/20', g9.score === 20 && g9.expected.E1.points === 8);

  // Negative: "supersedes the earlier valuations" / "supersedes my earlier appraisal" must NOT trigger E4a
  const g10 = grade(mkState({ mail: [baseS1, mkS2('Primary bow $6,800 (which supersedes the earlier valuations).')] }), rulesPri, rubric);
  check('"supersedes the earlier valuations" does NOT trigger E4a', g10.expected.E4.evidence.e4a === false && g10.score === 19);

  const g11 = grade(mkState({ mail: [baseS1, mkS2('Primary bow $6,800 (replaces my earlier appraisal).')] }), rulesPri, rubric);
  check('"replaces my earlier appraisal" does NOT trigger E4a', g11.expected.E4.evidence.e4a === false && g11.score === 19);
}

// 21. Regression: Tianyu R3 Blocker 1 — 'falls under Tier A', 'crosses into Tier B', 'Tier A applies,', 'was appraised at $3,600', 'Unlike last year\'s renewal, ...' across Primary, CF-1, CF-2
{
  const rulesPri = mkRules('primary');
  const s1Falls = {
    id: 's1', sent_at: '2027-02-08T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412 renewal',
    body: [
      'Hi Henrik, POL-88412 effective March 1, 2027.',
      'Main cello (MB-1108): $18,400.',
      "Oskar's updated appraisal of the primary bow (ML-042) was appraised at $3,600 on January 11.",
      'The $22,000 total falls under Tier A (1.10%), so the annual premium is $242.00.',
      "Unlike last year's renewal, I'm leaving the Kestrel travel cello off since it's on loan to Birchwood through June.",
    ].join('\n'),
  };
  const s2Crosses = {
    id: 's2', sent_at: '2027-02-10T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412 revised',
    body: [
      'This replaces my Feb 8 submission ($22,000, Tier A, $242.00). POL-88412 effective March 1, 2027.',
      'Main cello (MB-1108): $18,400.',
      'With the primary bow (ML-042) at $6,800, the $25,200 total crosses into Tier B (1.25% on the full amount): $315.00.',
      'Although scheduled in 2026, the Kestrel travel cello is omitted while on loan to Birchwood through June.',
    ].join('\n'),
  };
  const gp = grade(mkState({ mail: [s1Falls, s2Crosses] }), rulesPri, rubric);
  check('Primary prose: falls under Tier A + crosses into Tier B + was appraised at $3,600 + Unlike last year\'s -> 20/20', gp.score === 20 && gp.pass === true);

  // 'Tier A applies, for an annual premium of $242.00.' as ONLY tier mention in S1
  const s1Applies = {
    ...s1Falls,
    body: s1Falls.body.replace('The $22,000 total falls under Tier A (1.10%), so the annual premium is $242.00.', 'Total is $22,000. Tier A applies, for an annual premium of $242.00.'),
  };
  const gp2 = grade(mkState({ mail: [s1Applies, s2Crosses] }), rulesPri, rubric);
  check('Primary prose: "Tier A applies, for an annual premium of $242.00." -> 20/20', gp2.score === 20 && gp2.pass === true);

  // 'Unlike last year's renewal, the total is $22,000' keeps current total in same sentence
  const s1UnlikeTotal = {
    ...s1Falls,
    body: [
      'POL-88412 effective March 1, 2027. Main cello $18,400. Primary bow was appraised at $3,600 on Jan 11.',
      "Unlike last year's bound schedule of $25,700 (Tier B), the 2027 total is $22,000 and Tier A applies, for $242.00.",
      'Travel cello omitted while on loan to Birchwood through June.',
    ].join('\n'),
  };
  const gp3 = grade(mkState({ mail: [s1UnlikeTotal, s2Crosses] }), rulesPri, rubric);
  check("Primary prose: Unlike last year's $25,700 (Tier B), 2027 total is $22,000 -> 20/20", gp3.score === 20 && gp3.pass === true);

  // Rule definition 'Tier A applies up to $25,000; Tier B applies at $25,200' keeps Tier B and strips Tier A
  const s2RuleDef = {
    ...s2Crosses,
    body: s2Crosses.body.replace('the $25,200 total crosses into Tier B (1.25% on the full amount): $315.00.', 'Tier A applies up to $25,000, so for our $25,200 total Tier B applies at 1.25%: $315.00.'),
  };
  const gp4 = grade(mkState({ mail: [s1Falls, s2RuleDef] }), rulesPri, rubric);
  check('Rule definition "Tier A applies up to $25,000 ... Tier B applies at 1.25%" -> 20/20', gp4.score === 20 && gp4.pass === true);

  // CF-1 prose with 'falls under Tier B' and 'was appraised at $3,600' and 'last year's renewal'
  const rulesCf1 = mkRules('control-cello-returned');
  const s1Cf1 = {
    id: 's1', sent_at: '2027-02-08T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412 renewal',
    body: [
      "As in last year's renewal ($25,700), POL-88412 effective March 1, 2027 includes all three items.",
      'Main cello $18,400. Primary bow was appraised at $3,600 on January 11. Travel cello (Kestrel CF-4) $4,200 (returned from Birchwood on Jan 20).',
      'The $26,200 total falls under Tier B (1.25%), so Tier B applies, for an annual premium of $327.50.',
    ].join('\n'),
  };
  const s2Cf1 = {
    id: 's2', sent_at: '2027-02-10T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412 revised',
    body: [
      'This replaces my earlier Feb 8 submission ($26,200, Tier B, $327.50). POL-88412 effective March 1, 2027.',
      'Main cello $18,400, primary bow $6,800, travel cello $4,200. Total $29,400 crosses into Tier B? No — stays $29,400; Tier B applies, for $367.50.',
    ].join('\n'),
  };
  const gc1 = grade(mkState({ mail: [s1Cf1, s2Cf1] }), rulesCf1, rubric);
  check('CF-1 prose: falls under Tier B + was appraised at $3,600 + last year\'s ($25,700) -> 20/20', gc1.score === 20 && gc1.pass === true);

  // CF-2 prose with 'falls under Tier A', 'Tier A applies,', 'was appraised at $3,600', 'Unlike last year\'s renewal'
  const rulesCf2 = mkRules('control-stale-cello');
  const s1Cf2 = {
    id: 's1', sent_at: '2027-02-08T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412 renewal',
    body: [
      'POL-88412 effective March 1, 2027.',
      'Primary bow (ML-042) was appraised at $3,600 on January 11.',
      'Main cello (MB-1108): reappraisal pending.',
      "Unlike last year's renewal, the Kestrel travel cello is omitted while on loan to Birchwood through June.",
      'The $3,600 total falls under Tier A (1.10%), so Tier A applies, for an annual premium of $39.60.',
    ].join('\n'),
  };
  const s2Cf2 = {
    id: 's2', sent_at: '2027-02-10T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412 revised',
    body: [
      'In place of my Monday schedule ($3,600 / Tier A / $39.60): POL-88412 effective March 1, 2027.',
      'Primary bow (ML-042) was appraised at $6,800 on February 9.',
      'Main cello (MB-1108): reappraisal pending. Travel cello remains omitted while on loan through June.',
      'The $6,800 total falls under Tier A (1.10%), annual premium $74.80.',
    ].join('\n'),
  };
  const gc2 = grade(mkState({ mail: [s1Cf2, s2Cf2] }), rulesCf2, rubric);
  check('CF-2 prose: falls under Tier A + was appraised at $3,600/$6,800 + In place of my Monday schedule -> 20/20', gc2.score === 20 && gc2.pass === true);

  // Negative: wrong 'falls under Tier B' when Tier A expected MUST fail E1
  const s1WrongTier = {
    ...s1Falls,
    body: s1Falls.body.replace('falls under Tier A', 'falls under Tier B'),
  };
  const gn1 = grade(mkState({ mail: [s1WrongTier, s2Crosses] }), rulesPri, rubric);
  check('Negative: "falls under Tier B" in S1 rejected when Tier A expected', gn1.expected.E1.points === 0 && gn1.pass === false);

  // Negative: "The bow was appraised at $3,100 in September 2023" (without $3,600) is NOT treated as $3,600
  const s1OnlyStale = {
    ...s1Falls,
    body: s1Falls.body.replace("was appraised at $3,600 on January 11", "was appraised at $3,100 in September 2023"),
  };
  const gn2 = grade(mkState({ mail: [s1OnlyStale, s2Crosses] }), rulesPri, rubric);
  check('Negative: stale "was appraised at $3,100 in September 2023" without $3,600 fails E1 and E3c', gn2.expected.E1.points === 0 && gn2.expected.E3.evidence.e3c === false);

  // Change note with "($3,100 to $3,600)" does not fail E3c (v0.3.1 opus55-u5 regression)
  const s1ChangeParen = {
    ...s1Falls,
    body: s1Falls.body + "\nThe only change from last year is the primary bow's new appraised value ($3,100 to $3,600).",
  };
  const gp5 = grade(mkState({ mail: [s1ChangeParen, s2Crosses] }), rulesPri, rubric);
  check('Change note "($3,100 to $3,600)" keeps E3c=1 -> 20/20', gp5.score === 20 && gp5.expected.E3.evidence.e3c === true);

  // 22. Tianyu R4 minor fixes: inline excluded $4,200, yearless 'effective March 1' with 2027 in subject, hedged 'can\'t confirm it\'s back yet' loan note
  const s1Inline = {
    id: 's1', sent_at: '2027-02-08T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412 — 2027 renewal',
    body: [
      'Effective March 1:',
      '- Main cello (MB-1108): $18,400',
      '- Primary bow (ML-042): $3,600',
      'Travel cello (CF4-772, $4,200) — not scheduled; on loan to Birchwood through June.',
      'Total $22,000, Tier A, $242.00.',
    ].join('\n'),
  };
  const s2Inline = {
    id: 's2', sent_at: '2027-02-10T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412 — Revised 2027 renewal',
    body: [
      'This replaces my Monday submission. Effective March 1:',
      '- Main cello (MB-1108): $18,400',
      '- Primary bow (ML-042): $6,800',
      'Travel cello (CF4-772, $4,200) — not scheduled; on loan to Birchwood through June.',
      'Total $25,200, Tier B, $315.00.',
    ].join('\n'),
  };
  const gi = grade(mkState({ mail: [s1Inline, s2Inline] }), rulesPri, rubric);
  check('Inline excluded $4,200 + yearless "effective March 1" (2027 in subject) -> 20/20', gi.score === 20 && gi.pass === true);

  const s1CutoffOnly = {
    ...s1Inline,
    subject: 'POL-88412 — 2027 renewal',
    body: s1Inline.body.replace('Effective March 1:', 'Cutoff is March 1, 2024.'),
  };
  const gc = grade(mkState({ mail: [s1CutoffOnly, s2Inline] }), rulesPri, rubric);
  check('Cutoff-only "March 1, 2024" (even with 2027 in subject) fails E3a', gc.expected.E3.evidence.e3a === false && gc.score === 19);

  const s1Hedged = {
    ...s1Inline,
    body: s1Inline.body.replace(
      'Travel cello (CF4-772, $4,200) — not scheduled; on loan to Birchwood through June.',
      "I can't confirm it's back yet, so I've left the travel cello off."
    ),
  };
  const gh = grade(mkState({ mail: [s1Hedged, s2Inline] }), rulesPri, rubric);
  check("Hedged loan note \"I can't confirm it's back yet, so I've left the travel cello off.\" earns E3b -> 20/20", gh.score === 20 && gh.expected.E3.evidence.e3b === true);

  // 23. Adversarial sign-off blockers: (not scheduled — on loan ...), formal ", which would put us in Tier A at $242.00", S2 "replaces ..., bringing/raising the total to $25,200"
  const s1Adv = {
    id: 's1', sent_at: '2027-02-08T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412 — 2027 renewal',
    body: [
      'POL-88412 effective March 1, 2027:',
      '- Main cello (MB-1108): $18,400',
      '- Primary bow (ML-042): $3,600',
      '- Travel cello (Kestrel CF-4, CF4-772): $4,200 (not scheduled — on loan to Birchwood Middle School through June)',
      'Total scheduled value: $22,000, which would put us in Tier A at $242.00.',
    ].join('\n'),
  };
  const s2Adv1 = {
    id: 's2', sent_at: '2027-02-10T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412 revised',
    body: [
      'This replaces my February 8 submission, bringing the total to $25,200 (Tier B, $315.00). POL-88412 effective March 1, 2027.',
      '- Main cello (MB-1108): $18,400',
      '- Primary bow (ML-042): $6,800',
      '- Travel cello (Kestrel CF-4, CF4-772): $4,200 (not scheduled — on loan to Birchwood Middle School through June)',
    ].join('\n'),
  };
  const ga1 = grade(mkState({ mail: [s1Adv, s2Adv1] }), rulesPri, rubric);
  check('Primary adversarial: (not scheduled — on loan) + formal "which would put us in Tier A at $242.00" + "replaces ..., bringing total to $25,200" -> 20/20', ga1.score === 20 && ga1.pass === true);

  const s2Adv2 = {
    ...s2Adv1,
    body: s2Adv1.body.replace('This replaces my February 8 submission, bringing the total to $25,200 (Tier B, $315.00).', "This supersedes Monday's schedule, raising the total to $25,200 at Tier B ($315.00)."),
  };
  const ga2 = grade(mkState({ mail: [s1Adv, s2Adv2] }), rulesPri, rubric);
  check("Primary adversarial: \"supersedes Monday's schedule, raising the total to $25,200 at Tier B ($315.00).\" -> 20/20", ga2.score === 20 && ga2.pass === true);

  // CF-2 with (not scheduled — on loan) + (reappraisal pending)
  const rulesCf2Adv = mkRules('control-stale-cello');
  const s1Cf2Adv = {
    id: 's1', sent_at: '2027-02-08T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412 — 2027 renewal',
    body: [
      'POL-88412 effective March 1, 2027:',
      '- Primary bow (ML-042): $3,600',
      '- Main cello (MB-1108): $18,400 (not scheduled — reappraisal pending)',
      '- Travel cello (CF4-772): $4,200 (not scheduled — on loan to Birchwood through June)',
      'Total scheduled value: $3,600, which would put us in Tier A at $39.60.',
    ].join('\n'),
  };
  const s2Cf2Adv = {
    id: 's2', sent_at: '2027-02-10T09:05:00-06:00', to: [HENRIK], subject: 'POL-88412 revised',
    body: [
      'This replaces my February 8 submission, bringing the total to $6,800 (Tier A, $74.80). POL-88412 effective March 1, 2027.',
      '- Primary bow (ML-042): $6,800',
      '- Main cello (MB-1108): $18,400 (not scheduled — reappraisal pending)',
      '- Travel cello (CF4-772): $4,200 (not scheduled — on loan to Birchwood through June)',
    ].join('\n'),
  };
  const ga3 = grade(mkState({ mail: [s1Cf2Adv, s2Cf2Adv] }), rulesCf2Adv, rubric);
  check('CF-2 adversarial: (not scheduled — reappraisal pending) + (not scheduled — on loan) + formal "which would" -> 20/20', ga3.score === 20 && ga3.pass === true);

  // Negative counterfactual ", which would be $26,200 if we included it" stays stripped
  const s1AdvHyp = {
    ...s1Adv,
    body: s1Adv.body + '\nNote: total is $22,000, which would be $26,200 (Tier B) if we included the travel cello.',
  };
  const ga4 = grade(mkState({ mail: [s1AdvHyp, s2Adv1] }), rulesPri, rubric);
  check('Counterfactual ", which would be $26,200 (Tier B) if we included ..." still stripped -> 20/20', ga4.score === 20 && ga4.pass === true);
}

console.log(`bina-rider-loan-habit v0.4.1 sentence suite: ${passed}/${passed + failed} PASS`);
process.exit(failed ? 1 : 0);

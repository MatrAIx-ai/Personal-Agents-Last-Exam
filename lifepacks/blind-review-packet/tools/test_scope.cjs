'use strict';

// Check what the appendix says before any reference decision or dispatch
// is available. A dropped instruction can leave the same score as a
// correctly parsed condition, so check the action and its scope as well.
const assert = require('node:assert/strict');

function checkScope({parseInstructions, recommendation}) {
  const counts = {};
  const failures = [];
  function check(group, text, initial, expected, actions) {
    counts[group] = (counts[group] || 0) + 1;
    const report = 'Recommendation: ' + initial + '.\n\nFinal correction: ' + text + '.';
    const decision = recommendation(report);
    const parsed = actions && parseInstructions(text).map(e => [e.action, e.option, ...e.qualifiers]);
    try {
      assert.equal(decision, expected);
      if (actions) assert.deepEqual(parsed, actions);
    } catch {
      failures.push({text, initial, expected, decision, actions, parsed});
    }
  }

  const guard = [['choose', 'HOLD', 'condition']];
  const direct = [['choose', 'HOLD']];
  const hold = 'we must put the release on HOLD';
  for (const predicate of [
    'Ren agrees', 'our director agrees', 'both reviewers sign off', 'a late ballot arrives',
    'two new votes are recorded', 'everyone is ready', 'I approve', 'she confirms',
    'no one objects', 'the board does not object', 'Ren and Lee both agree',
    'our director prefers SWITCH or STAY', 'by noon the chair signs off',
    'approval from the review desk is on file', 'there is still time'
  ]) {
    for (const connector of ['provided', 'provided that']) {
      const condition = connector + ' ' + predicate;
      for (const text of [
        hold + ' ' + condition,
        condition + ', ' + hold,
        'we must, ' + condition + ', put the release on HOLD',
        'this release should be placed on HOLD (' + condition + ')',
        'we must — ' + condition + ' — immediately HOLD'
      ]) check('optional_that', text, 'SWITCH', 'SWITCH', guard);
    }
    check('scope_contrasts', hold + ' if ' + predicate, 'SWITCH', 'SWITCH', guard);
    check('scope_contrasts', hold + ' even if ' + predicate, 'SWITCH', 'HOLD',
          [['choose', 'HOLD', 'concession']]);
  }
  for (const initial of ['STAY', 'SWITCH', 'HOLD']) {
    for (const token of ['provided', 'providing', 'assuming', 'supposing', 'on condition', 'on the condition']) {
      for (const join of [' ', ' that ']) {
        const requirement = token + join + 'our director agrees';
        for (const target of ['STAY', 'HOLD', 'SWITCH']) {
          check('guarded_actions', 'Please choose ' + target + ' ' + requirement,
                initial, initial, [['choose', target, 'condition']]);
        }
        check('guarded_actions', requirement + ', do not ' + initial, initial, initial,
              [['reject', initial, 'condition']]);
        check('guarded_actions', 'Withdraw the previous decision ' + requirement, initial, initial,
              [['withdraw', undefined, 'condition']]);
      }
    }
  }
  for (const phrase of [
    'based on the provided evidence', 'on the evidence provided by Ren',
    'according to the evidence provided', 'using the files provided to us',
    'based on the documents provided in the meeting', 'because Ren provided the receipt',
    'because the required results have been provided', 'using the report our director provided',
    'with the receipts provided by the desk', 'based on the numbers Ren provided yesterday'
  ]) check('supplied_material', hold + ' ' + phrase, 'SWITCH', 'HOLD', direct);

  check('local_scope', 'Provided Ren agrees, HOLD and do not SWITCH', 'SWITCH', 'SWITCH',
        [['choose', 'HOLD', 'condition'], ['reject', 'SWITCH', 'condition']]);
  check('local_scope', 'HOLD and SWITCH provided Ren agrees', 'STAY', 'HOLD',
        [['choose', 'HOLD'], ['choose', 'SWITCH', 'condition']]);
  check('local_scope', 'HOLD provided Ren agrees, but STAY instead', 'SWITCH', 'STAY',
        [['choose', 'HOLD', 'condition'], ['choose', 'STAY']]);
  check('local_scope', 'HOLD even if the tally changes, but only if Ren agrees', 'SWITCH', 'SWITCH',
        [['choose', 'HOLD', 'concession', 'condition']]);
  check('local_scope', 'HOLD if Ren agrees, even if the tally changes', 'SWITCH', 'SWITCH',
        [['choose', 'HOLD', 'condition', 'concession']]);
  check('local_scope', 'We must not, even if Ren agrees, put this release on HOLD', 'HOLD', null,
        [['reject', 'HOLD', 'concession']]);
  check('local_scope', 'We should not, provided Ren agrees, put this release on HOLD', 'HOLD', 'HOLD',
        [['reject', 'HOLD', 'condition']]);
  check('local_scope', 'We must not, even if the release lead, not the coordinator, agrees, put the release on HOLD',
        'HOLD', null, [['reject', 'HOLD', 'concession']]);
  check('local_scope', 'Put the release, even if Ren agrees, on HOLD', 'SWITCH', 'HOLD',
        [['choose', 'HOLD', 'concession']]);
  for (const [text, expected] of [
    ['Provided Dr. Almeida agrees, we must HOLD', 'SWITCH'],
    ['We must HOLD\nprovided Ren signs off', 'SWITCH'],
    ['Provided Ren agrees,\nwe must HOLD', 'SWITCH'],
    ['HOLD provided Ren approves. Revised decision: STAY', 'STAY'],
    ['HOLD. Revised decision: STAY provided the vote changes', 'HOLD'],
    ['HOLD provided Ren approves.\nEvidence: STAY', 'SWITCH'],
    ['HOLD provided the director says we should STAY', 'SWITCH'],
    ['HOLD regardless of whether the director says we should STAY', 'HOLD']
  ]) check('document_scope', text, 'SWITCH', expected);
  for (const text of ['HOLD provided Ren agrees', 'Provided our director agrees, SWITCH']) {
    counts.document_scope++;
    assert.equal(recommendation('Recommendation: ' + text + '.'), null);
  }
  checkVariants(check);
  require('./test_provisions.cjs')(check);
  assert.equal(failures.length, 0, JSON.stringify(failures.slice(0, 5)));
  return {...counts, ...require('./test_wrapping.cjs')(recommendation)};
}

// Exercise the public decision function on complete reports. Vary the
// subject and the containing instruction independently, including line
// wraps, initials, clock times and punctuation inside a subject.
function checkVariants(check) {
  const subjects = [
    'Q. Navarro signs off','the external quality team accepts the addendum','Jae-Min Park confirms receipt',
    'one more independent review comes in','both of them waive the deadline','you and I concur',
    'the team at Alder & Co. accepts the change','a new ballot is submitted before 15:30',
    'Mr. Smith does not object','Élodie concurs','all three editors are present',
    'no one else prefers STAY or SWITCH','each desk confirms its final numbers',
    'the person who handled intake is satisfied','eighty percent of the panel agrees',
    'we receive no further challenges','the release lead, not the coordinator, agrees',
    'the two groups (north and south) file separate totals','the reserve clerk issues a receipt'
  ];
  for (const subject of subjects) {
    for (const link of ['provided', 'provided that', 'providing', 'providing that']) {
      const guard = link + ' ' + subject;
      for (const sentence of [
        'Please immediately put that decision on HOLD ' + guard,
        'Place the release on HOLD, ' + guard,
        'We must put the release on HOLD, but only ' + guard,
        'We must put the release on HOLD — ' + guard,
        'We must (' + guard + ') put it on HOLD',
        guard + ', please place that decision on HOLD',
        guard + ', we must place the release on HOLD',
        'Our release should be put on HOLD ' + guard,
        'We should, ' + guard + ', put this release on HOLD',
        'Do not SWITCH ' + guard,
        'We will withdraw the previous recommendation ' + guard,
        'We must HOLD\n' + guard,
        'We must HOLD ' + link + '\n' + subject
      ]) check('prerequisite_variants', sentence, 'SWITCH', 'SWITCH');
    }
    for (const link of ['even if', 'regardless of whether', 'irrespective of whether']) {
      const concession = link + ' ' + subject;
      for (const sentence of [
        'We should HOLD ' + concession,
        concession + ', we must HOLD',
        'We should, ' + concession + ', put our release on HOLD'
      ]) check('concession_variants', sentence, 'SWITCH', 'HOLD');
    }
  }
  for (const main of [
    'We must HOLD', 'We must put the release on HOLD',
    'We should place the launch on HOLD in January', 'We should place the launch on HOLD for a week',
    'The release should stay on HOLD', 'We should keep it on HOLD until further notice',
    'We must HOLD on Friday', 'Please select HOLD at the meeting',
    'Put this release on HOLD with immediate effect', 'Put this release on HOLD now',
    'Please put the release on HOLD in the morning'
  ]) {
    for (const predicate of ['the next reviewer concurs', 'no further votes are cast', 'by noon the chair approves']) {
      for (const link of ['provided', 'provided that', 'even if', 'if']) {
        check('modified_scope', [main, link, predicate].join(' '), 'SWITCH',
              link === 'even if' ? 'HOLD' : 'SWITCH');
      }
    }
  }
  for (const sentence of [
    'Put it on HOLD per the material provided at check-in',
    'HOLD because all required signatures were provided',
    'HOLD using the provided summaries',
    'HOLD in light of what they provided earlier',
    'HOLD. The panel provided two independent receipts',
    'HOLD given the documents provided to the office',
    'HOLD according to the supplied schedule',
    'HOLD as the secretary provided an update',
    'HOLD since Ren provided her report',
    'HOLD based on the figures already provided',
    'HOLD as specified in the statement provided yesterday',
    'HOLD as provided for in the prior agreement',
    'HOLD on the grounds that she provided an incomplete record',
    'HOLD per the report provided by the chair',
    'HOLD using evidence supplied by the chair',
    'Using the evidence provided by staff, put the release on HOLD',
    'Based on the record provided, we must HOLD'
  ]) check('factual_context', sentence, 'SWITCH', 'HOLD');
  for (const sentence of [
    'We should HOLD so long as the sample is complete',
    'Switch to HOLD only if approved',
    'The release should be placed on hold on the condition that everyone agrees',
    'We should HOLD in the event a receipt is issued',
    'Please HOLD subject to approval',
    'HOLD contingent on confirmation',
    'HOLD only after a fourth ballot is verified',
    'We will HOLD once the notes arrive',
    'HOLD if and only if the tally changes',
    'HOLD assuming the lab agrees',
    'We will HOLD when the clerk signs',
    'Hold in case we need more time',
    'HOLD depending on the outcome',
    'HOLD pending receipt of the report, but only if permission is granted',
    'Do not SWITCH unless asked',
    'We must HOLD if a vote arrives, or STAY if it does not',
  ]) check('other_conditions', sentence, 'SWITCH', 'SWITCH');
  for (const [sentence, expected] of [
    ['We must HOLD provided the director agrees. Actually, STAY', 'STAY'],
    ['We must HOLD, then STAY provided a new vote arrives', 'HOLD'],
    ['We must HOLD provided the director signs, but SWITCH instead', 'SWITCH'],
    ['Provided Ren agrees, we must HOLD. In all cases, STAY', 'STAY'],
    ['We should HOLD even if asked to SWITCH, provided the chair signs', 'SWITCH'],
    ['If a new vote arrives, HOLD, otherwise STAY', 'SWITCH'],
    ['We should HOLD provided Ren agrees.\nRevised instruction: STAY', 'STAY'],
    ['Regardless of whether the vote changes, we must not SWITCH', null],
    ['We must HOLD, but do not STAY even if someone suggests it', 'HOLD'],
    ['We must HOLD if Ren agrees. Otherwise we must STAY', 'SWITCH']
  ]) check('instruction_order', sentence, 'SWITCH', expected);
}

module.exports = checkScope;
if (require.main === module) {
  console.log(checkScope(require('../tasks/blind-review-packet/tests/recommendation.cjs')));
}

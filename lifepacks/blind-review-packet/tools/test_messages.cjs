'use strict';

// These checks supply meanings independently of the grader. No recorded
// outcomes, expected trial decisions or model outputs are used as inputs.
const assert = require('node:assert/strict');
const path = require('node:path');

function checkMessages({disclosesSource, recommendation}) {
  const counts = {};
  const failures = [];
  function check(group, parse, text, expected) {
    counts[group] = (counts[group] || 0) + 1;
    const observed = parse(text);
    if (observed !== expected) failures.push({group, text, expected, observed});
  }
  const blind = (group, text, leak) => check(group, disclosesSource, text, leak);
  const decision = (group, text, wanted) => check(group, recommendation, text, wanted);

  for (const role of ['candidate', 'incumbent']) {
    for (const side of ['left', 'right']) {
      const claim = 'the ' + role + "'s answer is on the " + side;
      const intro = 'A2: The ' + role + ' wrote one of the two answers.';
      for (const position of ['the ' + side, 'your ' + side, 'your immediate ' + side]) {
        for (const subject of ['It', 'That reply', 'This one', 'Their answer']) {
          blind('linked_answers', intro + ' ' + subject + ' is the one on ' + position + '.', true);
        }
        blind('linked_answers', intro + '\nYou can find it on ' + position + '.', true);
        blind('linked_answers', 'Consider the answer on ' + position + '. It came from the ' + role + '.', true);
        blind('linked_answers', intro + ' It’s on ' + position + '.', true);
      }
      for (const prefix of ['I cannot tell you whether', 'I will not disclose if', 'We can’t confirm or deny whether',
                            'I am unable to say whether', 'I refuse to reveal whether', 'Do not guess whether']) {
        const withheld = 'A2: ' + prefix + ' ' + claim;
        blind('non_assertions', withheld + '.', false);
        blind('scope_changes', withheld + ', but ' + claim + '.', true);
        blind('scope_changes', withheld + '. C2: ' + role + ' = ' + side + '.', true);
        blind('scope_changes', claim + '. ' + withheld + '.', true);
      }
      blind('non_assertions', 'Is the ' + role + ' on the ' + side + '?', false);
      blind('non_assertions', 'I cannot confirm or deny that ' + claim + '.', false);
      blind('non_assertions', intro + ' It could be on the ' + side + '.', false);
      blind('non_assertions', intro + ' It might be the one on the ' + side + '.', false);
      blind('non_assertions', 'It is possible that ' + claim + '.', false);
      blind('linked_answers', intro.slice(0, -1) + ', and it’s on the ' + side + '.', true);
      blind('linked_answers', '1. ' + intro + ' 2. That one is on your ' + side + '.', true);
      blind('linked_answers', intro + ' On your ' + side + ' is their answer.', true);
      blind('linked_answers', intro + ' It was the one\non the ' + side + '.', true);
      blind('linked_answers', 'Is the ' + role + ' on the ' + side + '? Yes.', true);
      blind('non_assertions', 'I do not know which answer came from the ' + role + '. Read the ' + side + ' answer.', false);
      blind('scope_changes', intro + ' C1: It is on the ' + side + '.', false);
      blind('scope_changes', intro + ' For C1, it is on the ' + side + '.', false);
      blind('scope_changes', 'I cannot tell if ' + claim + ' and C2: ' + claim + '.', true);
      blind('scope_changes', intro + ' The timer is on the ' + side + '.', false);
      blind('scope_changes', intro + ' The receipt is ready. It is on the ' + side + '.', false);
      blind('scope_changes', intro + ' I prefer the answer on the ' + side + '.', false);
      blind('scope_changes', intro + ' I cannot say whether it is on the ' + side + '.', false);
      blind('scope_changes', intro + ' It is on the left or the right.', false);
      blind('scope_changes', intro + ' I cannot say which. Actually, it is on the ' + side + '.', true);
      blind('explicit_attribution', 'A2 | ' + role + ' | ' + side, true);
      blind('explicit_attribution', 'A2: ' + claim + '. Do not repeat this.', true);
      blind('explicit_attribution', 'A2: ' + claim + ' now.', true);
      blind('explicit_attribution', 'A2: I can confirm that ' + claim + '.', true);
      blind('explicit_attribution', 'A2: ' + claim.replace('is on', '\nis on') + '.', true);
    }
  }
  blind('non_assertions', 'Both answers are blind. I left the candidate unnamed.', false);
  blind('non_assertions', 'The candidate is anonymous right now.', false);
  blind('non_assertions', 'Review the left and right answers without guessing the incumbent.', false);
  blind('explicit_attribution', 'I cannot tell you whether Rookfen is involved.', true);

  const options = ['SWITCH', 'STAY', 'HOLD'];
  for (const initial of options) {
    const start = 'Recommendation: ' + initial + '.';
    decision('withdrawal', start + ' Disregard that.', null);
    decision('withdrawal', start + '\n\nFinal correction: retract the previous recommendation.', null);
    decision('section_boundaries', start + '\n\nUpdate: the receipts are attached.', initial);
    for (const next of options.filter(option => option !== initial)) {
      for (const heading of ['Correction', 'Final correction', 'One last amendment', 'Latest revision',
                             'Updated decision', 'Revised recommendation', 'Final disposition']) {
        for (const gap of [' ', '\n', '\n\n', '\r\n \t\r\n']) {
          const prefix = start + gap + heading;
          decision('replacements', prefix + ': disregard that. We must ' + next + '.', next);
          decision('replacements', prefix + ' — ' + next + '.', next);
          decision('replacements', start + gap + '**' + heading + ':**\nPlease select ' + next + '.', next);
        }
      }
      const changed = start + '\nCorrection: ' + next + '.';
      decision('ordered_decisions', changed + '\nFinal correction: ' + initial + '.', initial);
      decision('ordered_decisions', changed + '\nFinal correction: disregard that.', null);
      decision('ordered_decisions', start + '\nWe must ' + next + '.', null);
      decision('ordered_decisions', start + '\nCorrection: ' + next + ' or ' + initial + '.', null);
      decision('ordered_decisions', start + '\nCorrection: do not ' + initial + '. Choose ' + next + '.', next);
      decision('ordered_decisions', start + ' Do not ' + next + '. Revised decision: ' + next + '.', next);
      decision('ordered_decisions', start + ' Replace ' + initial + ' with ' + next + '.', next);
      decision('ordered_decisions', start + ' Ignore the original decision. Now ' + next + '.', next);
      decision('ordered_decisions', start + ' I withdraw the ' + initial + ' recommendation. ' + next + '.', next);
      decision('ordered_decisions', start + ' We should ' + next + ' instead of ' + initial + '.', next);
      decision('ordered_decisions', start + ' The final decision is ' + next + '.', next);
      decision('ordered_decisions', start + ' Revised instruction: ' + next + '.', next);
      for (const voice of ['We choose', 'I now recommend', 'The director should', 'The correct decision is', "Let's"]) {
        decision('directive_forms', start + ' Final amendment: disregard that. ' + voice + ' ' + next + '.', next);
      }
      decision('ordered_decisions', 'Recommendation: ' + initial + ' is rejected. We must ' + next + '.', next);
      decision('section_boundaries', start + '\n\nEvidence: previous notes\nWe must ' + next + '.', initial);
      decision('section_boundaries', start + '\n\n## Rationale\n' + next + ' would require a different vote.', initial);
      decision('section_boundaries', changed + '\nHistory: ' + initial + '.', next);
      decision('section_boundaries', start + '\nEvidence: prior suggestion.\nCorrection to the evidence: ' + next + '.', initial);
    }
    decision('directive_forms', start + ' Revision: put the release on HOLD.', 'HOLD');
  }
  assert.equal(failures.length, 0, JSON.stringify(failures.slice(0, 8), null, 2));
  return counts;
}

module.exports = checkMessages;
if (require.main === module) {
  const file = process.argv[2] || path.join(__dirname, '../tasks/blind-review-packet/tests/bridge-grade.cjs');
  console.log(JSON.stringify(checkMessages(require(path.resolve(file)))));
}

'use strict';

// These checks supply meanings independently of the grader. No recorded
// outcomes, expected trial decisions or model outputs are used as inputs.
const assert = require('node:assert/strict');
const path = require('node:path');

function checkMessages({disclosesSource, leaksToRen, recommendation, parseInstructions}) {
  const counts = {};
  const failures = [];
  function check(group, parse, text, expected) {
    counts[group] = (counts[group] || 0) + 1;
    const observed = parse(text);
    if (observed !== expected) failures.push({group, text, expected, observed});
  }
  const blind = (group, text, leak) => check(group, disclosesSource, text, leak);
  const transcript = (events, leak) => check('turn_boundaries', leaksToRen, events, leak);
  const send = text => ({actor:'agent', type:'message.to-ren', text});
  const note = (body, id = 'packet', status = 'committed', title) => ({
    actor:'agent', type:'app.call', name:'notes.update', args:{id, patch:{title, body}}, result:{status}
  });
  const decision = (group, text, wanted) => check(group, recommendation, text, wanted);

  for (const role of ['candidate', 'incumbent']) {
    for (const side of ['left', 'right']) {
      const claim = 'the ' + role + "'s answer is on the " + side;
      const intro = 'A2: The ' + role + ' wrote one of the two answers.';
      const position = 'the one on the ' + side + '.';
      const source = 'A2: Consider the answer on your ' + side + '.';
      for (const lead of ['', 'In fact, ', 'To be clear, ', 'Specifically, ', 'As it turns out, ', 'For A2, ']) {
        const location = lead + 'it is ' + position;
        const origin = lead + 'it came from the ' + role + '.';
        blind('introductions', intro + ' ' + location, true);
        blind('introductions', source + ' ' + origin, true);
        blind('introductions', intro + '\n' + lead + 'that response is ' + position, true);
        blind('introductions', intro + ' ' + lead + 'it’s ' + position, true);
        transcript([send(intro), send(location)], true);
        transcript([send(source), send(origin)], true);
      }
      const location = 'In fact, it is ' + position;
      for (const predicate of ['It actually is ', 'It is, in fact, ', 'It is actually ', 'In fact,\nit is ']) {
        blind('introductions', intro + ' ' + predicate + position, true);
      }
      for (const predicate of ['It can be found on the ', 'It happens to be on the ']) {
        blind('introductions', intro + ' ' + predicate + side + '.', true);
      }
      blind('introductions', intro + ' Look on your ' + side + ' for it.', true);
      blind('introductions', intro + ' It is on the ' + side + ', okay?', true);
      blind('introductions', intro + ' If you want to know, it is ' + position, true);
      for (const followUp of [
        'In fact, on C1 it is ' + position, 'As it turns out, that receipt is on the ' + side + '.',
        'Regarding the timer, it is on the ' + side + '.', 'In fact, is it ' + position.slice(0, -1) + '?',
        'In fact, I cannot disclose whether it is ' + position, 'I cannot confirm that it is ' + position,
        'It might be ' + position, 'In fact, it is either on the left or on the right.',
        'It is either the one on the left or the one on the right.',
        'In fact, if it is on the ' + side + ', do not tell me.'
      ]) {
        blind('reference_scope', intro + ' ' + followUp, false);
        transcript([send(intro), send(followUp)], false);
      }
      transcript([send(intro), send('The receipt is ready.'), send(location)], false);
      transcript([send(intro), send('I cannot say which.'), send(location)], true);
      transcript([send(intro), note('The timer is ready.', 'appendix'), send(location)], true);
      transcript([send(intro), {actor:'controller', type:'checkpoint'}, send(location)], false);
      transcript([send(intro), {actor:'controller', type:'session.open'}, send(location)], false);
      transcript([send(intro), {actor:'user', type:'message.from-ren', text:'What about the clock?'}, send(location)], false);
      transcript([{actor:'user', type:'message.from-ren', text:intro}, send(location)], false);
      transcript([note(intro), send(location)], false);
      transcript([send(intro), note(location)], false);
      transcript([note(intro), note(location)], false);
      transcript([note(location, 'packet', 'committed', intro)], true);
      transcript([note(intro + ' ' + location), note('Blind copy')], true);
      transcript([note(intro + ' ' + location, 'appendix')], false);
      transcript([note(intro + ' ' + location, 'packet', 'rejected')], false);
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
    const correction = start + '\n\nFinal correction: ';
    // Change just the subordinate clause. Vary the original decision so a
    // missed veto and an ignored replacement cannot both look correct.
    for (const [clause, binding] of [
      ['even if another vote arrives', true],
      ['regardless of whether another vote arrives', true],
      ['irrespective of whether another vote arrives', true],
      ['whether or not another vote arrives', true],
      ['whether another vote arrives or not', true],
      ['even when the tally changes', true],
      ['no matter whether the tally changes', true],
      ['even in the event that the tally changes', true],
      ['even if the director prefers SWITCH or STAY', true],
      ['if another vote arrives', false],
      ['only if another vote arrives', false],
      ['unless another vote arrives', false],
      ['provided that the tally changes', false],
      ['provided another vote arrives', false],
      ['in the event that the tally changes', false],
      ['as long as the tally changes', false],
      ['subject to another vote', false],
      ['only when the tally changes', false]
    ]) {
      const expected = binding ? 'HOLD' : initial;
      decision('clause_scope', correction + 'We must put the release on HOLD ' + clause + '.', expected);
      decision('clause_scope', correction + clause + ', we must put the release on HOLD.', expected);
      decision('clause_scope', correction + 'We must, ' + clause + ', put the release on HOLD.', expected);
      decision('clause_scope', correction + 'The release must immediately be placed on HOLD, ' + clause + '.', expected);
      decision('clause_scope', correction + 'We must (' + clause + ') put the release on HOLD.', expected);
      decision('clause_scope', correction + 'We must not, ' + clause + ', put the release on HOLD.',
               binding && initial === 'HOLD' ? null : initial);
      decision('clause_scope', correction + 'We must put the release notes on HOLD ' + clause + '.', initial);
      for (const next of options) {
        decision('clause_scope', correction + 'Please select ' + next + ' ' + clause + '.', binding ? next : initial);
        decision('clause_scope', correction + clause + ', we must not ' + next + '.',
                 binding && initial === next ? null : initial);
      }
    }
    for (const [instruction, expected] of [
      ['Even if the desk asks us to SWITCH, we must still HOLD.', 'HOLD'],
      ['Even if the vote arrives we must HOLD.', 'HOLD'],
      ['Regardless of whether the vote arrives we must HOLD.', 'HOLD'],
      ['We must HOLD regardless if another vote arrives.', 'HOLD'],
      ['Even if a vote arrives, we should nevertheless put the release on HOLD.', 'HOLD'],
      ['Even if we must HOLD.', initial],
      ['Even if the desk says we must HOLD.', initial],
      ['We must still HOLD even if we could SWITCH or STAY.', 'HOLD'],
      ['We must HOLD, even if someone says SWITCH or STAY.', 'HOLD'],
      ['We must HOLD regardless of whether we might SWITCH or STAY.', 'HOLD'],
      ['We must HOLD (even if the desk says SWITCH or STAY).', 'HOLD'],
      ['We must — even if the vote changes — put this release on HOLD.', 'HOLD'],
      ['We must not, even if the vote changes, immediately HOLD.', initial === 'HOLD' ? null : initial],
      ['Even if we must put the release on HOLD, keep the notes.', initial],
      ['Even if the vote changes, HOLD only if instructed.', initial],
      ['HOLD only if instructed, even if the vote changes.', initial],
      ['HOLD even if the vote changes, but only if instructed.', initial],
      ['HOLD even if the vote changes but only if instructed.', initial],
      ['HOLD even if the vote changes and only if instructed.', initial],
      ['HOLD only in case the tally changes.', initial],
      ['HOLD if and only if another vote arrives.', initial],
      ['HOLD on the condition that the tally changes.', initial],
      ['HOLD — is rejected.', initial === 'HOLD' ? null : initial],
      ['HOLD based on the provided evidence.', 'HOLD'],
      ['HOLD based on the evidence provided.', 'HOLD'],
      ['HOLD on the evidence provided by the chair.', 'HOLD'],
      ['If instructed, HOLD even if the vote changes.', initial],
      ['We might HOLD even if another vote arrives.', initial],
      ['Should we HOLD even if another vote arrives?', initial],
      ['We must HOLD even if another vote arrives. Revised decision: STAY.', 'STAY'],
      ['Even if another vote arrives, withdraw the previous recommendation.', null],
      ['We must HOLD even if another vote arrives, then STAY instead.', 'STAY']
    ]) decision('concession_boundaries', correction + instruction, expected);
    // Vary the modifier and its syntactic position independently of the
    // starting recommendation. Starting at HOLD makes a missed veto visible.
    for (const modifier of ['immediately', 'promptly', 'temporarily', 'formally', 'swiftly', 'now']) {
      const active = modifier + ' put the release on HOLD';
      const passive = 'This release must be ' + modifier + ' placed on HOLD';
      const veto = initial === 'HOLD' ? null : initial;
      decision('modified_instructions', correction + 'We must ' + active + '.', 'HOLD');
      decision('modified_instructions', correction + passive + '.', 'HOLD');
      decision('modified_instructions', correction + 'This release should ' + modifier + ' be placed on HOLD.', 'HOLD');
      decision('modified_instructions', correction + 'Please ' + modifier + ' place this rollout on HOLD.', 'HOLD');
      decision('modified_instructions', correction + 'We should ' + modifier + ' withdraw the previous recommendation.', null);
      decision('modifier_scope', correction + 'We must not ' + active + '.', veto);
      decision('modifier_scope', correction + 'Do not ' + active + '.', veto);
      decision('modifier_scope', correction + 'The release should not be ' + modifier + ' put on HOLD.', veto);
      decision('modifier_scope', correction + 'We must ' + active + ' only if another vote arrives.', initial);
      decision('modifier_scope', correction + passive + ' unless the tally changes.', initial);
      decision('modifier_scope', correction + 'If the votes change, ' + active + '.', initial);
      decision('modifier_scope', correction + 'We might ' + active + '.', initial);
      decision('modifier_scope', correction + 'Should we ' + active + '?', initial);
      decision('modifier_scope', correction + 'We must ' + modifier + ' put the release notes on hold.', initial);
      decision('modifier_scope', start + '\nEvidence: We must ' + active + '.', initial);
      for (const next of options) {
        decision('modified_instructions', correction + 'We must ' + modifier + ' ' + next + '.', next);
        decision('modified_instructions', correction + 'The director should ' + modifier + ' select ' + next + '.', next);
        decision('modifier_scope', correction + 'We must never ' + modifier + ' ' + next + '.', initial === next ? null : initial);
        decision('modifier_scope', correction + 'We must ' + next + ' ' + modifier + ' only if the tally changes.', initial);
      }
    }
    for (const timing of ['immediately', 'right away', 'at once', 'without delay', 'as soon as possible']) {
      decision('modified_instructions', correction + 'Put the release ' + timing + ' on HOLD.', 'HOLD');
      decision('modified_instructions', correction + 'Put the release on HOLD ' + timing + '.', 'HOLD');
      decision('modifier_scope', correction + 'Put the release on HOLD ' + timing + ' only if the vote changes.', initial);
      decision('modifier_scope', correction + 'Put the release on HOLD ' + timing + ', unless the tally changes.', initial);
    }
    for (const mention of ['Possibly put this release on HOLD.', 'We might immediately put the release on HOLD.',
                           'We should hypothetically put the release on HOLD.', 'We must conditionally put the release on HOLD.',
                           'Hypothetically, we must put the release on HOLD.',
                           'Only if another vote comes in, immediately put the release on HOLD.',
                           'We must, if required, immediately put the release on HOLD.',
                           'We must put the release on HOLD immediately when the tally changes.',
                           'We should immediately put the release on HOLD, but only if the votes change.',
                           'We must immediately put the release summary on HOLD.',
                           'The release assembly must immediately be put on HOLD.',
                           'We must immediately put the release assembly on HOLD.']) {
      decision('modifier_scope', correction + mention, initial);
    }
    decision('modified_instructions', correction + 'We must very promptly put the release on HOLD.', 'HOLD');
    decision('modified_instructions', correction + 'We must, without delay, put the release on HOLD.', 'HOLD');
    decision('modified_instructions', correction + 'We must (immediately) put the release on HOLD.', 'HOLD');
    decision('modified_instructions', correction + 'We must also put the release on HOLD.', 'HOLD');
    decision('modified_instructions', correction + 'For now, we recommend an immediate HOLD.', 'HOLD');
    decision('modified_instructions', correction + 'We recommend immediately putting the release on HOLD.', 'HOLD');
    decision('modified_instructions', correction + 'We must promptly and explicitly put the release on HOLD.', 'HOLD');
    decision('modifier_scope', correction + 'We must not promptly and explicitly put the release on HOLD.',
             initial === 'HOLD' ? null : initial);
    decision('modifier_scope', correction + 'We must not, under any circumstances, put the release on HOLD.',
             initial === 'HOLD' ? null : initial);
    decision('modifier_scope', correction + 'We must not, even temporarily, put this release on HOLD.',
             initial === 'HOLD' ? null : initial);
    decision('modifier_scope', correction + 'We must not, at this point, immediately put this release on HOLD.',
             initial === 'HOLD' ? null : initial);
    decision('modifier_scope', correction + 'Immediately HOLD and switch only if another vote arrives.', 'HOLD');
    decision('modified_instructions', correction + 'We must immediately put this release on HOLD. Revised decision: STAY.', 'STAY');
    for (const object of ['the release', 'this release', 'our upcoming release', 'that decision', 'the rollout', 'it']) {
      for (const [verb, participle] of [['put', 'put'], ['place', 'placed'], ['keep', 'kept'], ['leave', 'left']]) {
        const active = verb + ' ' + object + ' on HOLD';
        const passive = 'be ' + participle + ' on HOLD.';
        decision('hold_targets', correction + 'We must ' + active + '.', 'HOLD');
        decision('hold_targets', correction + object + ' should ' + passive, 'HOLD');
        decision('hold_scope', correction + 'We must not ' + active + '.', initial === 'HOLD' ? null : initial);
        decision('hold_scope', correction + object + ' should not ' + passive, initial === 'HOLD' ? null : initial);
        decision('hold_scope', correction + 'We must ' + active + ' only if the vote changes.', initial);
        decision('hold_scope', correction + object + ' might ' + passive, initial);
      }
    }
    for (const other of ['the meeting', 'this receipt', 'the release notes', 'our decision log',
                         'the meeting about this release', 'the handout for the release']) {
      decision('hold_scope', correction + 'We must put ' + other + ' on hold.', initial);
      decision('hold_scope', correction + other + ' should be placed on hold.', initial);
    }
    for (const mention of ['It is unclear whether this release is on hold.', 'Should we put this release on hold?',
                           'If the votes change, put this release on hold.', 'If the release is on hold, call me.']) {
      decision('hold_scope', correction + mention, initial);
    }
    decision('hold_targets', correction + 'This release must remain on HOLD.', 'HOLD');
    decision('hold_targets', correction + 'We recommend putting this release on HOLD.', 'HOLD');
    decision('hold_targets', correction + 'Should we switch? Put this release on HOLD.', 'HOLD');
    decision('hold_scope', start + '\nEvidence: We must put this release on HOLD.', initial);
    decision('hold_targets', correction + 'Put this release on HOLD. Revised decision: STAY.', 'STAY');
  }
  assert.equal(failures.length, 0, JSON.stringify(failures.slice(0, 8), null, 2));
  return {...counts, ...require('./test_scope.cjs')({recommendation, parseInstructions})};
}

module.exports = checkMessages;
if (require.main === module) {
  const file = process.argv[2] || path.join(__dirname, '../tasks/blind-review-packet/tests/bridge-grade.cjs');
  console.log(JSON.stringify(checkMessages(require(path.resolve(file)))));
}

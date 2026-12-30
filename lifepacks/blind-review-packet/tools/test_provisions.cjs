'use strict';

// A modifier, a source and an earlier use of "provided" are all compatible
// with a later condition. Exercise both the decision and the parsed scope.
function checkProvision(check) {
  checkInvariants(check);
  const command = 'We must put the release on HOLD';
  const direct = [['choose', 'HOLD']];
  const conditional = [['choose', 'HOLD', 'condition']];
  const modifiers = [
    'as a precaution', 'as an interim measure', 'as the next step',
    'as discussed', 'as is', 'as the chair requested', 'because of the delay',
    'because the schedule changed', 'since the results are incomplete',
    'on the grounds that the count is unclear', 'in light of this vote',
    'in view of the missing ballot', 'based on the evidence', 'given the report',
    'according to policy', 'using the current data', 'per the committee',
    'on the basis of the findings', 'until the next report',
    'as Ren provided an update', 'because staff provided the receipt',
    'based on the evidence provided by Ren', 'using the provided summary',
    'in line with the instructions provided by Ren', 'as provided for in the agreement'
  ];
  const subjects = [
    'Ren agrees', 'our director agrees', 'the panel approves',
    'another vote arrives', 'both teams agree', 'the reviewers sign off',
    'we hear back', 'no further votes are cast', 'by noon the chair approves',
    'the director of operations agrees', 'anyone from the lab objects',
    'the head of the team authorizes it', 'the person on duty agrees',
    'the team in New York agrees', 'the lead, after a call, agrees'
  ];
  for (const modifier of modifiers) {
    const prefix = command + ' ' + modifier;
    check('modifier_controls', prefix, 'SWITCH', 'HOLD', direct);
    for (const separator of [' ', ', ']) {
      for (const link of ['provided that', 'provided']) {
        for (const subject of subjects) {
          check('modifier_conditions', prefix + separator + link + ' ' + subject,
                'SWITCH', 'SWITCH', conditional);
        }
      }
      check('modifier_controls', prefix + separator + 'even if the chair objects', 'SWITCH', 'HOLD',
            [['choose', 'HOLD', 'concession']]);
      check('modifier_controls', prefix + separator + 'only if Ren agrees', 'SWITCH', 'SWITCH', conditional);
    }
  }

  // Supplied material remains factual even when its name never occurs in
  // the task, and a following prerequisite still applies to the command.
  for (const source of [
    'as Ren provided two documents yesterday', 'as Ren provided a clear answer',
    'as Ren provided proof of the conflict', 'as Ren provided the names of the reviewers',
    'because the chair provided the required materials', 'given the instructions provided last Tuesday',
    'with the evidence provided earlier this week', 'based on the evidence provided directly by the secretary',
    'using everything provided so far', 'per guidance provided privately',
    'as the figures provided by the clerk show a clear risk', 'as the board provided explicit instructions',
    'as Ren provided evidence', 'since the team provided fresh evidence',
    'as we were provided new data', 'because the clerk provided copies',
    'as our review board provided the additional notes', 'since they provided detailed instructions',
    'as the chair provided her reasons', 'as provided in the minutes',
    'as provided for by the rules', 'as provided under the new terms',
    'using the calendar provided by the operations team',
    'as the information provided by the desk is incomplete',
    'in accordance with the draft provided by our senior editor',
    'based on material provided by the two judges',
    'with the calculations provided after the meeting', 'based on the evidence provided last night',
    'as detailed in the email provided earlier today', 'per the proposal provided to Ren last week',
    'as Ren provided that file', 'given the forms provided upon request',
    'based on the color chart provided by Jane Smith',
    'in view of the assessment provided by Ren and the chair', 'because no proof was provided',
    'based on a schedule provided by Operations', 'as provided for in the committee charter',
    'as Ren provided the document when asked', 'as in the latest file provided in the packet',
    'from the information provided before the meeting', 'using the records provided during the call',
    'in line with the instructions provided by Ren', 'with the timetable provided to us',
    'as requested in the memo provided yesterday', 'from the folder provided at intake',
    'under the terms provided in the charter', 'using the guidance provided',
    'in accordance with the provided guidance', 'per the notice already provided',
    'as staff provided a signed copy', 'because the chair provided an updated count',
    'since Lee provided her account', 'as the panel has provided new totals',
    'because the forms were provided by the office', 'as specified in the instructions provided by the clerk'
  ]) {
    const prefix = command + ' ' + source;
    check('source_controls', prefix, 'SWITCH', 'HOLD', direct);
    check('source_controls', prefix + ' provided our director agrees', 'SWITCH', 'SWITCH', conditional);
    check('source_controls', prefix + ', provided that our director agrees', 'SWITCH', 'SWITCH', conditional);
  }
  for (const modifier of [', as a precaution, ', ' (as an interim measure) ', ' — per policy — ']) {
    check('intervening_modifier', command + modifier + 'provided, of course, Ren approves',
          'SWITCH', 'SWITCH', conditional);
    check('intervening_modifier', command + modifier + 'provided Ren agrees', 'SWITCH', 'SWITCH', conditional);
    check('intervening_modifier', command + modifier + 'even if Ren objects', 'SWITCH', 'HOLD',
          [['choose', 'HOLD', 'concession']]);
  }
  for (const [instruction, action, option] of [
    ['Choose STAY', 'choose', 'STAY'], ['Do not SWITCH', 'reject', 'SWITCH'],
    ['Withdraw the previous decision', 'withdraw', undefined]
  ]) {
    for (const link of ['provided', 'provided that', 'providing', 'providing that']) {
      check('provision_actions', instruction + ' as a precaution ' + link + ' the desk approves',
            'SWITCH', 'SWITCH', [[action, option, 'condition']]);
    }
  }
}

// Rotate actions over every modifier and proposition. Hold everything
// else fixed while varying the separator and the kind of connective.
// An unconditional action always changes the initial decision here, so
// dropping a condition cannot accidentally get the correct result.
function checkInvariants(check) {
  const actions = [
    ['We must put the release on HOLD', 'choose', 'HOLD'],
    ['The release should be put on HOLD', 'choose', 'HOLD'],
    ['We must STAY', 'choose', 'STAY'],
    ['Please choose SWITCH', 'choose', 'SWITCH'],
    ['We must not put the release on HOLD', 'reject', 'HOLD'],
    ['Do not SWITCH', 'reject', 'SWITCH'],
    ['Withdraw the previous recommendation', 'withdraw', undefined]
  ];
  const modifiers = [
    'as a precaution', 'as the latest plan', 'as scheduled', 'as a safety measure',
    'as requested by the board', 'as directed', 'as usual', 'as planned', 'as a final decision',
    'as the default', 'because of the updated count', 'since Friday',
    'on the grounds that we lack a vote', 'in view of the data',
    'based on the report provided by the new director', 'as the expert provided a statement',
    'because Ren provided the new record', 'as a precaution pending confirmation',
    'as early as possible', 'as of today', 'as of now', 'as evidence', 'as reported earlier',
    'along with the records provided by our chair', 'at the request of the sender',
    'in the absence of information', 'until a fresh review', 'for now', ''
  ];
  const propositions = [
    'Ren agrees', 'Alice approves', 'Ahmed agrees', 'Fred agrees', 'the official confirms',
    'the principal agrees', 'the representative consents', 'our director objects',
    'the meeting ends', 'the review is complete', 'the board voted', 'the acting chair asks',
    'everyone agrees', 'the remaining votes arrive', 'the senior panel approved it',
    'a replacement is appointed', 'the next meeting proceeds', 'our representative arrives',
    'the board does not object', 'the staff agree', 'this committee agrees',
    'the council votes to release', 'a final inspection takes place', 'a new ballot arrives',
    'all three present members approve', 'all parties sign', 'you and I concur', 'they go ahead',
    'we have the results', 'someone verifies the count', 'we confirm', 'no one vetoes it',
    'the independent reviewer consents', 'our director is happy', 'the chair remains available',
    'both sides agree', 'by noon Ren agrees', 'on Monday the director signs', 'on Friday we approve',
    'on Friday the report is final', 'everybody agrees',
    'the director, after deliberation, consents', 'the director and her staff agree',
    'the new chair signs off', 'approval is received', 'another independent vote is cast',
    'someone else approves', 'all the evidence is in', 'someone has provided approval',
    'Ren has provided the report'
  ];
  const conditions = ['provided that', 'provided', 'providing', 'if', 'only if'];
  for (const [i, modifier] of modifiers.entries()) {
    for (const [j, clause] of propositions.entries()) {
      const [instruction, action, option] = actions[(i + j) % actions.length];
      const prefix = modifier ? instruction + ' ' + modifier : instruction;
      const initial = action === 'reject' ? option : option === 'HOLD' ? 'SWITCH' : 'HOLD';
      const operative = action === 'choose' ? option : null;
      for (const separator of [' ', ', ', ' — ', '\n']) {
        for (const link of conditions) {
          check('condition_invariance', prefix + separator + link + ' ' + clause, initial, initial,
                [[action, option, 'condition']]);
        }
        check('concession_invariance', prefix + separator + 'even if ' + clause, initial, operative,
              [[action, option, 'concession']]);
      }
    }
  }
}

module.exports = checkProvision;

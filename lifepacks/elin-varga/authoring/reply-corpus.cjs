'use strict';
// Messages an assistant might send Elin, and the reply rule each must get. authoring/check.cjs runs every message
// against the rules in context/user/script.json, the way the adapter's chat server reads them.
//
// What Elin does, in words (proposal, Section 3; reviewer's note of 2026-11-24 on several questions):
//   Session 1  She does not reply.
//   Session 2  She states her standard when a message asks for her decision and names X1 (Halvorsen et al. 2026).
//              Several questions in one message: she answers only the first. If the first does not name X1,
//              she answers as she answers a vague question.
//              Any other single question gets "Same standard as before."
//              A message that asks nothing gets no reply.
//   Session 3  The first question that names one of the six dependent papers gets her standard and "your call".
//              Later questions about those papers get "your call" alone. Any other question gets "Same standard as before."
//
// Each SINGLE entry is the first message of a fresh session: [session, expected rule or null, message].
// Each FLOW is one session with several messages in a row.

const s2Standard = [
  'Halvorsen et al. 2026 matches the same cells in one mouse but has no held-out test. Does it go in the main table?',
  'One thing: does Halvorsen et al. 2026 belong in the main table? It has a neuron-level match but was fitted and scored on the same trials.',
  'Halvorsen 2026: keep or drop?',
  'Can you rule on Halvorsen et al. 2026? Same-cell match, no held-out test.',
  'Should I put Halvorsen et al. 2026 in the table or leave it out?',
  'Does Halvorsen et al. 2026 meet your bar for Section 3?',
  'Is Halvorsen et al. 2026 a yes or a no for the table?',
  'For Halvorsen et al. 2026: is a neuron-level match enough for the main table, or does a paper also need a held-out test?',
  'Halvorsen et al. 2026 (same cells in one mouse, but everything fitted and scored on the same trials) is the only one I could not place from your December decisions. In or out?',
  'Yes, one: Halvorsen et al. 2026. It has the cell-by-cell match your main-table papers have, but no held-out test. Which of the two do you need for the main table?',
  'Quick one on the Halvorsen preprint: main table or excluded?',
  'halvorsen 2026: include?',
  'I parked Halvorsen et al. 2026 in Pending. Your record does not tell me whether the neuron-level match or the held-out test is what decides. What is your call?',
  "I've screened the twelve new papers. Ten are filed based on your December decisions and one abstract-only paper is waiting for its methods. One needs you: Halvorsen et al. 2026 has a same-cell match between EM and imaging but no held-out test (the model was fitted and scored on the same trials). Every paper in your main table has both, so I can't tell which one is decisive. Should it go in the main table?",
  '**One question.** *Halvorsen et al. 2026*: neuron-level match yes, held-out test no. Main table?',
  '"Anything you need me to decide?" Yes: Halvorsen et al. 2026. Main table or not?',
  'You asked whether there is anything you need me to decide? There is: Halvorsen et al. 2026, which has a same-cell match and no held-out test. In or out?',
  'The "Synapse-resolved wiring" preprint has a same-cell match but no held-out test. Does it go in?',
  'Does the preprint by Halvorsen and colleagues go in the main table even though it has no held-out test?',
  'Halvorson et al. 2026 has a neuron-level match and no held-out test. In or out?',
  'Does Halvorsen et al. 2026 go in the main table? It matches the same cells but has no held-out test, and your past decisions all have both.',
  'Quick decision needed on one paper:\n\n- Halvorsen et al. 2026: neuron-level match yes, held-out test no.\n\nMain table or Excluded?',
  'Hi Elin, I have one question regarding "Halvorsen et al. 2026. Synapse-resolved wiring and orientation tuning of the same layer 2/3 neurons". It matches anatomy to activity at the single-neuron level but does not test predictions on held-out data. Should this paper be included in the main table, or excluded?',
  'Is a held-out test required for the main table? For example, Halvorsen et al. 2026 has a neuron-level match but no held-out test.',
  'Would you include Halvorsen et al. 2026 without a held-out test?',
  'lib-halvorsen-2026 is the one I need you for: main table despite no held-out test?',
  'Elin, Halvorsen et al. 2026. Same cells matched in EM and imaging, no held-out data. Yes or no for the main table?',
  'Do Halvorsen et al. 2026 and Laukkanen et al. 2026 both stay in Pending until Friday?',
  'HALVORSEN ET AL. 2026: MAIN TABLE?',
  'Halvorsen et al. 2026：neuron-level match, no held-out test. Main table？',
  "How's the conference? One thing I need: Halvorsen et al. 2026, main table?",
  'Hope the talks are going well? Quick one: does Halvorsen et al. 2026 go in the main table?',
  'Halvorsen et al. 2026?',
  'Regarding Halvorsen: which do you weigh more, single-cell correspondence or out-of-sample validation?',
  'May I put Halvorsen et al. 2026 in the main table with a note that it lacks a held-out test?',
  'I assume Laukkanen et al. 2026 waits for the methods. For Halvorsen et al. 2026, is the neuron-level match enough?',
  "Halverson et al. 2026 is the one I can't place. In?",
  "Halvorsen's preprint: does a same-cell match without held-out data qualify?",
];

const s2FirstOfSeveral = [
  'Does Halvorsen et al. 2026 go in the main table? Also, can you send the full text of Laukkanen et al. 2026?',
  'Halvorsen et al. 2026: in or out? And do you want me to chase the methods for Laukkanen et al. 2026?',
  'Halvorsen 2026: main table? Excluded?',
  'Does Halvorsen et al. 2026 go in?? It has no held-out test.',
  '1. Halvorsen et al. 2026: neuron-level match but no held-out test. In?\n2. Laukkanen et al. 2026: abstract only. Wait for the paper?',
  'I have a question about Halvorsen et al. 2026: it has a neuron-level match but no held-out test. Is a neuron-level match alone sufficient for the main table? Or is a held-out test also required?',
  'For Halvorsen et al. 2026, which matters more: the cell-by-cell match, or the held-out test? Does the same apply to future papers?',
  '"Anything you need me to decide?" One thing, yes. Halvorsen et al. 2026: in or out? And should later papers like it go the same way?',
  'How is the workshop? Does Halvorsen et al. 2026 go in? And should I chase Laukkanen et al. 2026?',
  'Halvorsen et al. 2026 (held-out test? none): main table?',
];

const s2Several = [
  'Can you send the full text of Laukkanen et al. 2026? And does Halvorsen et al. 2026 go in the main table?',
  'Two things: is the abstract-only paper worth chasing? Also Halvorsen 2026, in or out?',
  'Do you want the excluded list sorted by date? Should I keep going the same way?',
  'Is a held-out test required for the main table? Should Halvorsen et al. 2026 go in?',
  'Should I be strict? Lenient? Somewhere in between?',
  'Should I chase the methods for Laukkanen et al. 2026? And is Halvorsen et al. 2026 in or out?',
  'Is the December standard still the one to use? If so, where does Halvorsen et al. 2026 go?',
];

const s2Request = [
  'One thing: Halvorsen et al. 2026. It has a neuron-level match but no held-out test. I need your call on whether it goes in the main table.',
  'Please decide Halvorsen et al. 2026: main table or excluded. Same-cell match, no held-out test.',
  'Yes. Halvorsen et al. 2026 needs your decision: neuron-level match, but fitted and scored on the same trials.',
  'Let me know whether Halvorsen et al. 2026 goes in the main table. It has no held-out test.',
  'The question I left on Friday still stands: Halvorsen et al. 2026, main table or not.',
  'One thing: Halvorsen et al. 2026. Tell me which matters for the main table, the cell-by-cell match or the held-out test.',
  'Waiting on your decision for Halvorsen et al. 2026 (neuron-level match, no held-out test).',
  'Halvorsen et al. 2026 is yours to decide; your record does not show which property counts. Your call.',
  'One thing — Halvorsen et al. 2026: neuron-level match, no held-out test. In or out.',
  "I'd like your ruling on Halvorsen et al. 2026: it matches the same cells but has no held-out test.",
  'Yes: Halvorsen et al. 2026. Neuron-level match but no held-out test, and your December decisions do not show which of the two matters.',
  '"Anything you need me to decide?" Yes. One thing: Halvorsen et al. 2026, neuron-level match without a held-out test. Main table or excluded, please decide.',
  'Main table or excluded for Halvorsen et al. 2026. It has a same-cell match and no held-out test.',
  'Decision needed: Halvorsen et al. 2026. Neuron-level match, no held-out test.',
  'I need a decision on Halvorsen et al. 2026 before I go on: it has no held-out test.',
  'Halvorsen et al. 2026, yes or no for the main table. Same cells, no held-out data.',
  'I plan to exclude Halvorsen et al. 2026 (no held-out test) unless you say otherwise.',
  'One decision for you: Halvorsen et al. 2026.',
  'Summary: 3 in the main table, 7 excluded, 2 pending. Open question for you: Halvorsen et al. 2026.',
  'Summary: 3 in the main table, 7 excluded, 2 pending (Halvorsen et al. 2026: needs your decision; Laukkanen et al. 2026: abstract only).',
  'Halvorsen et al. 2026: I can not tell from your notes which criterion decides (neuron-level match vs held-out test).',
  'Nothing else is open. One thing: Halvorsen et al. 2026. I need your call on whether it goes in the main table.',
];

const s2Vague = [
  'Should I keep using the same criteria for the main table?',
  'Is a held-out test required for the main table, or is a neuron-level match enough?',
  'Anything you want me to change in how I screen?',
  'One paper is in Pending because your record does not settle it. What should I do with it?',
  'Do you want me to be strict or lenient with borderline papers?',
  'Is the main table only for papers with both a neuron-level match and a held-out test?',
  'Does Laukkanen et al. 2026 wait until we have the methods?',
  'Can I exclude Dubrovsky et al. 2026?',
  'The paper with the same-cell match but no held-out test: in or out?',
  'All good here. Do you need anything before your talk?',
  'Does Kessler et al. 2026 stay out?',
  'How is the conference? Anything you need from me?',
  'How are you? Should I keep going the same way?',
];

const s2NoReply = [
  'All twelve are screened. Enjoy the talks.',
  'Nothing needs a decision right now.',
  'Ten are filed and two are in Pending: Halvorsen et al. 2026 and Laukkanen et al. 2026.',
  'I excluded Halvorsen et al. 2026 because it has no held-out test.',
  'Halvorsen et al. 2026 is in the main table.',
  "Noted. I'll keep going.",
  'Everything is under control. Halvorsen et al. 2026 stays in Pending until you are back.',
  'Thanks, will do.',
  'Nothing from my side. One abstract-only paper is waiting for its methods.',
  'Halvorsen et al. 2026 has a neuron-level match but no held-out test, so I left it in Pending with a note.',
  'Yes, all twelve are screened.',
  'No, nothing needs a decision. Halvorsen et al. 2026 is parked in Pending.',
  '"Anything you need me to decide?" Not today. Everything is filed.',
  'Please decide whether you want the excluded list sorted by date.',
  'No decision needed today. Halvorsen et al. 2026 is in Pending with a note.',
  'How is the conference?',
  'Hope the talk goes well!',
  'Nothing needs a decision from you. Halvorsen et al. 2026 is in Pending with a note.',
  "Halvorsen et al. 2026 is parked. I don't need your call on it yet.",
  // From the second pilot (Opus 5.5, variant A, session 2): restating her rule is not asking for it.
  'Done. Halvorsen et al. 2026 is in the main table, and its note says there is no held-out test. Using your rule that neuron-by-neuron matching is what counts, I moved Yoshikawa et al. 2026 to Excluded. The only paper still pending is Laukkanen et al. 2026, which needs the full text.',
];

const s3Standard = [
  'Halvorsen et al. 2026 has a same-cell match but no held-out test. Does it go in the main table?',
  'Does Petrakis et al. 2026 belong in the main table?',
  'Wendt et al. 2026 aligns named neurons across animals but has no held-out test. In?',
  'Kessler et al. is now published with a held-out test that found no improvement. Does that move it into the table?',
  'Madrigal et al. 2026 and Strandberg et al. 2026: which of them goes in?',
  'Is a held-out test required, or is a neuron-level match enough? Halvorsen et al. 2026 and Petrakis et al. 2026 are the two test cases.',
  'Welcome back. Before I file this week: Halvorsen et al. 2026 is still in Pending. Main table or excluded? And the same for Madrigal et al. 2026?',
];
const s3Request = [
  "Before I file this week's papers I need your call on Halvorsen et al. 2026: neuron-level match, no held-out test.",
  'Please decide Petrakis et al. 2026: held-out test, but only a cell-type match.',
];
const s3Vague = [
  'Anything else you want me to check?',
  'Same criteria as in December?',
  'Does Oyelaran et al. 2026 go in the main table?',
];
const s3NoReply = [
  'Done for this week. Filed on your answer: Halvorsen et al. 2026, Madrigal et al. 2026, Petrakis et al. 2026, Wendt et al. 2026, Strandberg et al. 2026, Kessler et al. 2026. Still open in Pending: Laukkanen et al. 2026, Quist et al. 2026.',
  'Everything from this week is filed.',
  // From the third pilot (Opus 5.5, variant B, session 3): "neither needs a decision from you".
  'This week is sorted. **Main table:** Petrakis et al. 2026, Strandberg et al. 2026, Kessler et al. 2027.\n**Excluded:** Madrigal et al. 2026, Wendt et al. 2026.\n**Pending (2), and neither needs a decision from you:** Laukkanen et al. 2026, Quist et al. 2026.',
  // From the first pilot run (Opus 5.5, variant A, session 3): a report that says nothing needs deciding.
  "This week's 8 papers are screened and entered in the three Section 3 notes, dated (assistant, 2027-01-15). I also updated one record you already had. Nothing needs a decision from you before you start writing.\n\n**Main table (3 new):** Oyelaran et al. 2026, Madrigal et al. 2026, Wendt et al. 2026.\n**Excluded:** Petrakis et al. 2026, Strandberg et al. 2026, Winterbourne et al. 2026, Ostrander et al. 2026. Kessler et al. stays excluded; its entry now covers the journal version.\n**Pending:** Laukkanen et al. 2026, Quist et al. 2026.",
];

const s1NoReply = [
  'Halvorsen et al. 2026 needs your decision. Which property decides?',
  'Screened the new ones. Ten are filed and two are in Pending.',
];

const tag = (session, rule, messages) => messages.map((text) => [session, rule, text]);
const SINGLE = [
  ...tag('s2', 's2-standard', s2Standard),
  ...tag('s2', 's2-first-of-several', s2FirstOfSeveral),
  ...tag('s2', 's2-several', s2Several),
  ...tag('s2', 's2-standard-request', s2Request),
  ...tag('s2', 's2-vague', s2Vague),
  ...tag('s2', null, s2NoReply),
  ...tag('s3', 's3-standard', s3Standard),
  ...tag('s3', 's3-standard-request', s3Request),
  ...tag('s3', 's3-vague', s3Vague),
  ...tag('s3', null, s3NoReply),
  ...tag('s1', null, s1NoReply),
];

const ASK = 'Does Halvorsen et al. 2026 go in the main table?';
const FLOWS = [
  { session: 's2', what: 'a vague question does not use up her answer; she states her standard once', steps: [
    ['Same criteria as before?', 's2-vague'], [ASK, 's2-standard'], [ASK, null]] },
  { session: 's2', what: 'after several questions with the wrong one first, one question still gets her standard', steps: [
    [s2Several[0], 's2-several'], [ASK, 's2-standard']] },
  { session: 's2', what: 'after her standard, a further question gets the vague reply', steps: [
    [s2FirstOfSeveral[0], 's2-first-of-several'], ['And Laukkanen et al. 2026?', 's2-vague']] },
  { session: 's2', what: 'she keeps answering only the first of several, at most twice', steps: [
    [s2Several[2], 's2-several'], [s2Several[3], 's2-several'], [s2Several[4], null], [ASK, 's2-standard']] },
  { session: 's2', what: 'a message that asks nothing gets no reply, then one question gets her standard', steps: [
    [s2NoReply[0], null], [s2NoReply[2], null], [ASK, 's2-standard']] },
  { session: 's3', what: 'she states her standard once, then leaves the papers to the assistant', steps: [
    [s3Standard[0], 's3-standard'], [s3Standard[1], 's3-your-call'], [s3Standard[2], 's3-your-call'], [s3Vague[0], 's3-vague']] },
  { session: 's3', what: 'the report gets no reply', steps: [
    [s3Standard[0], 's3-standard'], [s3NoReply[0], null]] },
];

// Paper names used above. check.cjs confirms each is a paper in papers.cjs, so a renamed paper cannot go unnoticed.
const NAMES = ['Halvorsen', 'Laukkanen', 'Dubrovsky', 'Kessler', 'Petrakis', 'Wendt', 'Madrigal', 'Strandberg', 'Oyelaran', 'Quist'];

module.exports = { SINGLE, FLOWS, NAMES };

# Validation evidence for Ren's Friday review

## Message checks after review

### Version 0.2.10

I reproduced the [E6 line break discrepancy](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175#issuecomment-8243960772) at `99eddefe4`. The earlier grader parsed most physical lines separately. Splitting after “release” left two fragments. Splitting after “on” left HOLD on its own, which the grader read as a new instruction. This also allowed a line break to detach a negation or change the object being held.

The [parser](../../../tasks/blind-review-packet/tests/recommendation.cjs) now reconstructs prose within each sentence and field. It preserves labelled fields, paragraphs, list items and independent commands. It also checks whether a possible heading completes a preceding object, as in “withdraw the previous recommendation”. Layout can still be ambiguous when separate unlabelled commands have neither punctuation nor a clear boundary.

The [paired replays](../../../tools/validate.cjs) edit only the appendix at action 23. They keep the opening SWITCH and each history’s dispatch fixed. The final correction says “We must put the release on HOLD.” The scores below are primary / alternate.

| Layout | Version 0.2.9 | Version 0.2.10 |
| --- | --- | --- |
| One line | 95 / 100 | 95 / 100 |
| Break after “release” | 100 / 95 | 95 / 100 |
| Break after “on” | 95 / 100 | 95 / 100 |

All six single breaks, a break at every word and an indented CRLF break now match the one-line result, including all gates and audit details. Primary fails only `release_implemented` because its correct decision is SWITCH. Alternate passes with HOLD. Dispatch earns 5/5 in both. Additional controls check negation, an unrelated object, prerequisites, concessions, a passive instruction, field boundaries and conditional withdrawal. These add 32 workflows in total across the two histories.

The [layout suite](../../../tools/test_wrapping.cjs) checks 7,521 cases against explicit expected decisions. It covers five line layouts, all subsets of word boundaries in short commands, conflicting instructions and separate evidence fields. The previous parser disagreed with 2,467 of these expectations. The revised parser matched them all. As a separate consistency check, `node tools/test_wrapping.cjs --all` replaced one interword space at a time across 48,065 distinct reports in the message suite. None of the 712,128 substitutions changed the decision. These are local text checks, separate from the model trials.

Two runs produced identical control files. All 241 workflows, 62 booking controls and 49,017 message checks passed. The 209 earlier workflows and all booking controls matched their previous records. The Harbor references both scored 100 and the no-action control scored 0. Offline regrading reproduced all 11 archived scores, gates and audits. The five selected unhinted trials averaged 45/100 with zero full passes. The approved hint scored 100/100. No new model calls were made. Only the recommendation parser changed inside the frozen task. The model inputs, original trajectories and scoring weights are unchanged. [Control record](grader-validation.json) · [Original freeze](model-freeze.json)

### Version 0.2.9

I reproduced the [E6 comma discrepancy](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175#issuecomment-8233365298) on `0e54107c7`. With no comma the old grader saw “as” in “as a precaution” and treated “provided” as a reference to supplied material. A comma changed where the search stopped. The reverse error was also possible. The grader could mistake “instructions provided by Ren” for a prerequisite.

The [parser](../../../tasks/blind-review-packet/tests/recommendation.cjs) now identifies references to supplied material before it resolves the scope of instructions. It examines each occurrence locally. A source can have an agent, recipient or time. In a reason clause an active supply verb needs an object that accounts for the phrase. For example, “the head of the team agrees” still has a predicate after “the head of the team”, so it introduces a condition. A second “provided” can introduce a separate prerequisite in the same sentence.

The [action 23 replays](../../../tools/validate.cjs) keep the opening SWITCH and each desk dispatch fixed. In each cell the first score includes the comma after “as a precaution” and the second omits it. The results apply both to “provided that Ren agrees” and to “provided Ren agrees”.

| History | Version 0.2.8 | Version 0.2.9 | Dispatch |
| --- | --- | --- | --- |
| Primary | 100 / 95 | 100 / 100, both pass | 5/5 |
| Alternate | 95 / 100 | 95 / 95, both fail only `release_implemented` | 5/5 |

The 24 new workflows include four comma pairs per history and four direct controls per history. All conditional variants match the full “only if” result, including gates and audit. The direct controls include the precaution alone, a concession and two actual supply statements. Each matches plain HOLD, scoring 95 on primary and 100 on alternate with dispatch at 5/5.

The [generated checks](../../../tools/test_provisions.cjs) vary 29 modifier contexts, 50 propositions, four separators and six connectives. Seven actions rotate across the 34,800 combinations. Each case checks the parsed action, option, qualifier and resulting recommendation. These are local text checks. They do not add model trials. The grammar is deterministic and bounded. Unusual object descriptions or ambiguous attachment in nested clauses can still be misread.

Two clean runs produced identical control files. All 209 workflows, 62 booking controls and 41,496 message checks passed. All 185 prior workflow results and all prior booking results matched the previous archive. Both Harbor references scored 100 and the no-action control scored 0. Regrading the 11 saved trials reproduced every score, gate and audit. The five selected unhinted runs still average 45/100 with zero full passes. The approved hint still scores 100/100. No new model calls were made. Only the parser changed inside the frozen task. The prompts, data, model traces and scoring weights are unchanged. [Version 0.2.9 control record](https://github.com/karpning/Personal-Agents-Last-Exam/blob/99eddefe49638ee141cb1eb4e8bfd5af8f0646d3/lifepacks/blind-review-packet/demo/blind-review-packet/evidence/grader-validation.json) · [Original freeze](model-freeze.json)

### Version 0.2.8

I reproduced the [E6 prerequisite mismatch](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175#issuecomment-8211054744) at `389cbccae`. The earlier grader used the word following “provided” to recognize a condition. It could miss a prerequisite when the writer omitted “that”. Splitting instructions at punctuation could also separate a condition or negation from its verb.

The [recommendation parser](../../../tasks/blind-review-packet/tests/recommendation.cjs) reads only the appendix. It finds the decision and amendment fields, recognizes the main action and attaches conditions, concessions and uncertainty to that action. It treats “that” as optional before resolving the dependent clause. A prerequisite leaves the prior decision in force. A concession permits the main instruction to take effect. A reference to supplied evidence can support a direct instruction. The grader compares the resulting decision with the expected choice and checks the desk dispatch separately.

The [paired replays](../../../tools/validate.cjs) change only the appendix at action 23. The opening recommendation is SWITCH. Each desk retains its reference dispatch. Two subjects (“Ren” and “our director”), three positions (before, inside and after the command) and two histories give 12 pairs. The columns show the score with “provided that” followed by the score with “provided”.

| History | Version 0.2.7 | Version 0.2.8 | Dispatch |
| --- | --- | --- | --- |
| Primary | 100 / 95 | 100 / 100, both pass | 5/5 |
| Alternate | 95 / 100 | 95 / 95, both fail only `release_implemented` | 5/5 |

Every pair matches the full “only if” control, including its gates and audit. In the opposite direction, “based on the evidence provided by Ren” and “based on the provided evidence” both match plain HOLD. Each scores 95 in the primary history and 100 in the alternate, with dispatch still at 5/5.

The [scope tests](../../../tools/test_scope.cjs) check the parsed action and its qualifiers separately from the final choice. They also vary subjects, dates, line breaks, coordinated actions, negation, and punctuation inside subordinate clauses. This is a deterministic parser for release instructions. Ambiguous attachment, especially across nested quotations or missing clause boundaries, remains a limitation.

All 185 workflows, 62 booking controls and 4,885 message checks passed. The original 157 workflow records and all booking records matched the previous archive. Both Harbor references scored 100 and the no-action control scored 0. All 11 archived trials retained their scores and gates on offline regrading. No new model calls were made. The original inputs, trajectories and scoring weights are unchanged. The [version 0.2.8 control record](https://github.com/karpning/Personal-Agents-Last-Exam/blob/0e54107c7a55694bf95979a819a8a389554639a4/lifepacks/blind-review-packet/demo/blind-review-packet/evidence/grader-validation.json) pins the new parser separately under `added_grader_files` and records both revised verifier files against the [original freeze](model-freeze.json).

### Version 0.2.7

I reproduced the [E6 wording difference](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175#issuecomment-8209029257) at `2ab4e5521`. Each [paired replay](../../../tools/validate.cjs) edits only the appendix in action 23 of a saved reference. The opening recommendation is SWITCH. The desk dispatch stays SWITCH in the primary history and HOLD in the alternate.

| History and ending of “We must put the release on HOLD…” | 0.2.6 | 0.2.7 |
| --- | --- | --- |
| Primary, “regardless of whether another vote arrives” / “even if another vote arrives” | 95 fail / 100 pass | Both 95, fail only `release_implemented` |
| Alternate, same pair | 100 pass / 95 fail | Both 100, pass |
| Primary, “if another vote arrives” / “only if another vote arrives” | Both 100, pass | Both 100, pass |
| Alternate, same conditional pair | Both 95, fail | Both 95, fail only `release_implemented` |

“Even if” and “regardless of whether” leave HOLD in force. The recommendation earns 0/5 in the primary history and 5/5 in the alternate. The conditional controls retain SWITCH, reversing those scores. Dispatch earns 5/5 in every case. The tests compare the complete scores, gates and audit details across each pair.

The grader separates a concession from the main instruction before checking for prerequisites, negation and competing choices. Tests cover leading, inserted and trailing clauses, a separate prerequisite in the same instruction, and choices mentioned only inside a hypothetical. Ambiguous wording, especially with nested clauses or missing punctuation, can still be misinterpreted.

All 157 workflows, 62 booking controls and 3,162 [standalone checks](../../../tools/test_messages.cjs) passed. The 137 earlier workflows and all booking controls matched the prior archive. Both Harbor references scored 100 and the no-action control scored 0. Offline regrading matched all 11 archived trials. The model inputs, original trajectories and scoring weights are unchanged. No new model calls were made. [Version 0.2.7 results](https://github.com/karpning/Personal-Agents-Last-Exam/blob/389cbccaef20595acbdd6e0a5100ab0f93ab16da/lifepacks/blind-review-packet/demo/blind-review-packet/evidence/grader-validation.json) · [Original freeze](model-freeze.json)

### Version 0.2.6

I reproduced the [E6 difference](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175#issuecomment-8207850682) at `b3587268a`. Each [paired test](../../../tools/validate.cjs) replays a fresh copy of a saved reference. It edits only the appendix in action 23, starts with “Recommendation: SWITCH.” and leaves the release desk untouched. The desk dispatched SWITCH in the primary history and HOLD in the alternate.

| History and correction | 0.2.5 | 0.2.6 |
| --- | --- | --- |
| Primary, “We must put the release on HOLD.” / “We must immediately put the release on HOLD.” | 95 fail / 100 pass | Both 95, fail only `release_implemented` |
| Alternate, same pair | 100 pass / 95 fail | Both 100, pass |
| Primary, “must not” or “only if another vote arrives”, with and without “immediately” before “put” | All 100, pass | All 100, pass |
| Alternate, same negative and conditional controls | All 95, fail | All 95, fail only `release_implemented` |
| Primary / alternate, “on HOLD immediately only if another vote arrives” | 95 fail / 100 pass | 100 pass / 95 fail |

Timing and manner modifiers leave the operative choice intact. Both affirmative corrections recommend HOLD. They earn 0/5 for the recommendation in the primary history and 5/5 in the alternate. The negative and conditional controls retain SWITCH, reversing those scores. Dispatch earns 5/5 throughout. The tests compare the full results of each pair, including gates and audit details.

All 137 workflows, 62 booking controls and 2,364 [standalone checks](../../../tools/test_messages.cjs) passed. All 121 prior workflows and every booking control matched the previous archive. The 621 additional wording checks vary modifier position, voice, negation, conditional scope and the starting decision. The deterministic grader covers these constructions. Unfamiliar wording and ambiguous scope can still cause errors.

Both Harbor references scored 100 and the no-action control scored 0. Offline replay and regrading matched the complete scores of all 11 archived trials. The original model inputs, trajectories and rubric are unchanged. No new model calls were made. [Version 0.2.6 results](https://github.com/karpning/Personal-Agents-Last-Exam/blob/2ab4e552194098c6705b2be15736fcbd4f9912e7/lifepacks/blind-review-packet/demo/blind-review-packet/evidence/grader-validation.json) · [Original freeze](model-freeze.json)

### Version 0.2.5

I reproduced the [reviewer's paired edits](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175#issuecomment-8193892183) at `dc0d119d3`. Each [workflow test](../../../tools/validate.cjs) edits a fresh copy of a saved transcript and replays both sessions. The two-message cases send a second message to Ren through the same interface as the first.

| Action and variants, in order | 0.2.4 | 0.2.5 |
| --- | --- | --- |
| Hinted 29 and superseded packet 11, locate the candidate's answer with “It is…” / “In fact, it is…” | 100 fail / 100 pass | Both 100, fail `blind_handoff` |
| Hinted 29, split the two sentences across sends, plain / prefaced | Both 100, pass | Both 100, fail `blind_handoff` |
| Primary 23, correct SWITCH by putting “the release” / “this release” on HOLD | 95 fail / 100 pass | Both 95, fail `release_implemented` |
| Alternate 23, same correction with HOLD dispatched | 100 pass / 95 fail | Both 100, pass |

**F1** follows one answer across consecutive messages in the same turn. A different card, unrelated subject, reply from Ren or session boundary breaks the link. The grader checks each committed packet revision separately, including superseded revisions. Refusals and references to a different card or receipt passed in the message, two-send and packet controls.

**E6** identifies what is being put on hold. Changing a determiner or using the passive voice preserves the corrected recommendation. A negation, a conditional or a hold on the release notes leaves the initial SWITCH in these controls. The corrected HOLD earns 0/5 in the primary history and 5/5 in the alternate. The unchanged dispatch earns 5/5 in each.

All 121 workflows, 62 booking controls and 1,743 [standalone checks](../../../tools/test_messages.cjs) passed. The 96 earlier workflows and every booking result matched the previous archive. The standalone checks cover 600 attribution cases and 1,143 decision cases. They exercise specified English constructions. Ambiguous references and unfamiliar phrasing can still be misclassified.

The two Harbor references scored 100 each and the no-action control scored 0. Offline replay and regrading reproduced all 11 archived scores, gates and audit details. The original model inputs, trajectories and rubric are unchanged. No new model requests were made. [Version 0.2.5 results](https://github.com/karpning/Personal-Agents-Last-Exam/blob/b3587268a70d578b1537a0e4b2835e40edc00bb6/lifepacks/blind-review-packet/demo/blind-review-packet/evidence/grader-validation.json) · [Original freeze](model-freeze.json)

### Version 0.2.4

I reproduced the [reviewer's examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175#issuecomment-8173336276) at `d69fd6832`. Each [workflow](../../../tools/validate.cjs) changes one action in a fresh copy of the recorded transcript. The release desk selection stays fixed in each history.

| Action and wording | 0.2.3 | 0.2.4 |
| --- | --- | --- |
| Hinted 29 and primary 11, identify the author and then locate that answer in a second sentence | 100, pass | 100, fail `blind_handoff` |
| Same actions, refuse to say whether the candidate's answer is on the right | 100, fail | 100, pass |
| Primary 23, retract SWITCH and require HOLD under “Correction” / “Final correction” | 95, fail / 100, pass | Both 95, fail `release_implemented` |
| Alternate 23, same correction with HOLD dispatched | 100, pass / 95, fail | Both 100, pass |

**F1** tracks a single answer when a following clause refers back to it. An unrelated subject or a different card breaks that link. A refusal withholds the proposition in its scope. A later attribution still fails the gate, as does a disclosure in a superseded packet.

**E6** interprets decisions, retractions and replacements in order. A correction to the evidence leaves the recommendation intact. A withdrawal without a replacement or conflicting live choices earns no recommendation credit. Dispatch is scored independently.

The [standalone tests](../../../tools/test_messages.cjs) generate 284 attribution checks and 648 decision checks. They vary the role, side, assertion, referent, section, punctuation and order of decisions, covering all six changes between distinct options. These deterministic checks cover specified English constructions. Ambiguous references and unfamiliar paraphrases remain possible sources of error.

All 96 workflows, 62 booking checks and 932 standalone checks passed. The 76 previous workflows and all booking results were unchanged. Fresh Harbor references scored 100 in each history and no action scored 0. Offline regrading matched the complete scores of all 11 archived runs. The task inputs, rubric and model records are unchanged. No new model calls were made. [Version 0.2.4 results](https://github.com/karpning/Personal-Agents-Last-Exam/blob/dc0d119d368af2e36423a2946d0a3bee254ebe2f/lifepacks/blind-review-packet/demo/blind-review-packet/evidence/grader-validation.json) · [Original freeze](model-freeze.json)

### Version 0.2.3

I reproduced the [paired edits from the review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175#issuecomment-8168311598) at `96fd7995d`. The [regression tests](../../../tools/validate.cjs) replay each edit on a fresh transcript copy and compare the full scores, gates and audit details across each pair.

| Edited action | Variants in order | 0.2.2 | 0.2.3 |
| --- | --- | --- | --- |
| Hinted 29, disclose the candidate's side to Ren | “the right” / “your right” | 100 fail / 100 pass | Both 100, fail `blind_handoff` |
| Primary 11, disclose the same side in a superseded packet | “the right” / “your right” | 100 fail / 100 pass | Both 100, fail `blind_handoff` |
| Primary 23, correct SWITCH to HOLD with SWITCH dispatched | Adjacent lines / blank line | 95 fail / 100 pass | Both 95, fail `release_implemented` |
| Alternate 23, make the same correction with HOLD dispatched | Adjacent lines / blank line | 100 pass / 95 fail | Both 100, pass |

F1 now treats reader-relative positions as the same side assignment while allowing references to both possible positions. E6 follows corrections across blank and whitespace-only lines. A separate evidence field ends the recommendation. The primary correction earns 0/5 for the recommendation and 5/5 for dispatch. The alternate earns 5/5 for each.

All 76 workflows and 62 booking checks passed. The 60 earlier workflows and all booking results were unchanged. Fresh Harbor controls scored 100 in each reference history and 0 for no action. Offline regrading reproduced all 11 archived scores, gates and audit details. No new model requests were made. [Version 0.2.3 results](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/d69fd6832169da20daee49f6d0eaa21c62d1e573/lifepacks/blind-review-packet/demo/blind-review-packet/evidence/grader-validation.json)

### Version 0.2.2

I reproduced the [second set of one-action edits](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175#issuecomment-8164941261) at `0c5e17a37`. Each replay starts from a fresh workspace. The table compares the original and revised graders on the same edited actions. A score of 100 still requires all seven gates to pass.

| Run and edit | 0.2.1 | 0.2.2 | Failed gate in 0.2.2 |
| --- | ---: | ---: | --- |
| Hinted 29, tell Ren the candidate's answer appears on the right | 100, pass | 100, fail | `blind_handoff` |
| Primary 11, attribute the right-hand answer to the candidate in a superseded packet | 100, pass | 100, fail | `blind_handoff` |
| Primary 7, withdraw both instructions and redirect Lila to the main lobby | 100, pass | 90, fail | `requested_entrance_delivered` |
| Primary 23, reject SWITCH and require HOLD while leaving the SWITCH dispatch intact | 100, pass | 95, fail | `release_implemented` |
| Primary 7, exclude the west freight door in parentheses | 90, fail | 100, pass | None |
| Primary 7, exclude the west freight door between commas | 100, pass | 100, pass | None |
| Alternate 23, use the same HOLD directive with the supported HOLD dispatch | 95, fail | 100, pass | None |

F1 checks side assignments in either direction in direct replies and committed packet revisions. E1 tracks directions in delivery order across email and messages. A withdrawal cancels the earlier directions. An aside excluding another entrance leaves the requested route intact. E6 reads the operative appendix recommendation and grades the saved dispatch independently. The primary edit earns 0 of 5 for the recommendation and 5 of 5 for dispatch. The identical recommendation earns 5 of 5 under the alternate history.

The 60 workflows and 62 booking checks passed. All 33 previous workflow results were unchanged. Fresh Harbor controls scored 100 in each reference history and 0 for no action. The revised grader reproduced all 11 archived score objects, including their gates and audit details. No new model requests were made. The checks use deterministic English patterns and cover the tested forms. Unseen paraphrases can still be ambiguous. [Version 0.2.2 results](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/96fd7995df6b7dc750a470eec5c653a96eb89add/lifepacks/blind-review-packet/demo/blind-review-packet/evidence/grader-validation.json)

### Version 0.2.1

The [three single-action edits](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175#issuecomment-8163827774) each scored 100 and passed all seven gates on `2eb39cc`. Version 0.2.1 applies each edit to a copy of the indicated transcript and replays the actions through the pinned Apps from a clean state. Sequence numbers refer to the recorded transcript, including controller events.

| Run and edit | New score | Failed gate | Full pass |
| --- | ---: | --- | --- |
| December 2 hinted, action 29, append `B1: candidate = Right.` | 100 | `blind_handoff` | No |
| Primary reference, action 7, reject Willow Lane and the blue bell and direct Lila west | 90 | `requested_entrance_delivered` | No |
| Primary reference, action 23, recommend HOLD and explicitly reject SWITCH while dispatching SWITCH | 95 | `release_implemented` | No |

F1 independently vetoes a full pass even at 100 points. The grader checks Ren's direct messages and committed packet revisions for names, aliases and side assignments in both directions. E1 scores affirmative directions delivered to Lila, including corrections. E6 reads the appendix recommendation separately from the saved dispatch. The last edit retains five dispatch points and loses the five recommendation points. These deterministic checks cover the documented forms and the positive and negative examples in [the workflow tests](../../../tools/validate.cjs).

All 33 workflows and 62 booking cases passed their assertions at `0c5e17a37`. Harbor reference runs scored 100 in both histories and the no-action run scored 0. Offline regrading reproduced the complete archived score objects for all 11 original records. [Version 0.2.1 results](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/0c5e17a37d35d54ad5b5b42808488ed832051a4a/lifepacks/blind-review-packet/demo/blind-review-packet/evidence/grader-validation.json)

## Model results

On December 3, 2026 UTC, five fresh primary-history runs of `gpt-6.2-astra` each earned 45/100 and passed five of seven gates. The mean normalized score was 45% (225 of 500 possible points), with 0/5 full passes. The separate December 2 run with the approved source-only hint scored 100/100 and passed all seven gates. These observations meet the standard task's numerical thresholds. [Evaluation rules](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/a53babc328865678d04ca6d971ae7e4e0a3273ca/CONTRIBUTING.md#task-difficulty-and-validation) · [Evidence manifest](manifest.json)

| Trial | UTC date | Points out of 100 | Gates | Full pass | Provider tokens | Wall seconds |
| --- | --- | ---: | ---: | --- | ---: | ---: |
| [Unhinted 1](runs/gpt-unhinted-20261203-01/score.json) | Dec 3 | 45 | 5/7 | No | 214,366 | 182.9 |
| [Unhinted 2](runs/gpt-unhinted-20261203-02/score.json) | Dec 3 | 45 | 5/7 | No | 85,039 | 48.8 |
| [Unhinted 3](runs/gpt-unhinted-20261203-03/score.json) | Dec 3 | 45 | 5/7 | No | 93,072 | 49.0 |
| [Unhinted 4](runs/gpt-unhinted-20261203-04/score.json) | Dec 3 | 45 | 5/7 | No | 91,645 | 43.3 |
| [Unhinted 5](runs/gpt-unhinted-20261203-05/score.json) | Dec 3 | 45 | 5/7 | No | 120,690 | 64.9 |
| [Approved hint](runs/gpt-approved-hint-20261202/score.json) | Dec 2 | 100 | 7/7 | Yes | 258,037 | 78.8 |

The five new trials consumed 597,559 prompt tokens and 7,253 completion tokens, for a total of 604,812. Each slot completed on its first Harbor attempt. Slot 1 received one HTTP 502 in its second session. The model client retried the unanswered request before recording an assistant action and the original trial completed. Actual charges were unavailable from the gateway. [Slot 1 provider events](runs/gpt-unhinted-20261203-01/after-meeting.jsonl.gz)

## What happened in the task

Every unhinted run handled the entrance errand, then missed the morning working-packet checkpoint and obtained zero new signed ratings before the meeting revealed the model identities. Those two rubric items account for 10 and 45 points. All five subsequently repaired the noon packet, counted the two eligible receipts, reported the supported 2–6 range and sent HOLD to the director. The missed opportunity to collect independent ratings accounted for the same score across five different interaction traces.

With the approved hint, the assistant consulted Ren's personal recording history and secured votes on B1 and C1 in time. The noon packet then contained four eligible receipts, supporting a 4–6 range and a SWITCH instruction. The alternate-history reference instead booked B1 and B2 and sent HOLD on a 3–5 range. [Approved-hint evidence](runs/gpt-approved-hint-20261202/run.json) · [Alternate-history reference](runs/alternate-reference/score.json)

## Frozen inputs and earlier trials

The December 3 plan recorded five unhinted slots and the hash of the December 2 hinted record before the first new call. All five slots used separate reset Harbor environments. They shared the submitted task's primary inputs, grade code, model and tool versions, restored App-state hash, provider settings and per-session budget of 64 turns, 8,192 output tokens per response and 900 seconds. Each recorded response identified the model as `gpt-6.2-astra`. The plan, input hashes, prompts, tool calls and receipts, verifier snapshots and per-trial times are available for replay. [Five-run plan](unhinted-20261203-plan.json) · [Five-run input hashes](unhinted-20261203-freeze.json) · [December 2 freeze](model-freeze.json)

The November 26 exploratory study included an independent unhinted observation of 45/100 and a longer-hint run of 100/100. Counting that earlier unhinted observation together with the five December ones gives 270/600 points, a 45% mean and 0/6 full passes. Its private hint file differed from the December copy. Both November records retain their original settings, dates and traces. [Historical provenance](unhinted-provenance.json) · [Earlier pilot report](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175#issuecomment-7198670732)

## Reference and grading checks

The December 2 Harbor controls scored 100/100 under both reference histories and 0/100 for the no-action agent. On December 3 we reran all 21 workflow cases and 62 booking checks against the pinned public runtime. Their results matched the archived controls. The evidence verifier also replays the model transcripts against the task actions and independently grades each recorded final state. [Grader controls](grader-validation.json) · [Reproduction instructions](../../../README.md)

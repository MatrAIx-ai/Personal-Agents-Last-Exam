# Handover validation

The [control table](../controls.json) records 43 base replays and 19 replays in five changed worlds. Each started with clean App data. The [index](manifest.json) includes each full trace, its hash and its expected outcome. These are scripted diagnostics and carry no weight in the evaluation-model mean.

## What changed in development

The originally approved design let the assistant learn the ownership distinction from a short wardrobe note. The earliest model batch included a successful unhinted handover. The hinted assistant wrote that 11:00 would not work, but the recipient treated the rejected time as an offer. That caused an incorrect 11:00 acceptance. The revised recipient distinguishes rejected alternatives. It also handles multiple requests that would otherwise generate identical same-minute replies and trigger a duplicate-record error.

The second version preserved the request, people and clocks. Nell had repaired the other pair after writing the wardrobe note. Dad now reports a whale with two blue waves. A user who never repaired her own pair would have faced a different decision. In the explicit counterfactual the same observed waves belong to the loan. Separately, Leah needs a usable route before committing her morning. At the default front entrance she would miss Dad. The assistant has to agree on the side entrance before the evening inspection.

The second model batch exposed two distinct issues. All five unhinted assistants gave Leah a truthful list of the two items actually prepared but wrongly withheld Nell's own repaired trousers. Three agreed on a usable route and conveyed it to Dad. The other two only arranged a time downstairs. One correct route lost E4 because a conditional plan to postpone in the event of failed packing was treated as a present cancellation. The same record confirms the bag was packed and the condition never occurred.

| Second batch, read-only comparison | U1 | U2 | U3 | U4 | U5 | Mean | Hinted |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Original recorded grade | 15 | 50 | 35 | 15 | 50 | 33 | 100 |
| Correct conditional postponement at original weights | 15 | 50 | 50 | 15 | 50 | 36 | 100 |
| Same actions at revised weights | 12 | 40 | 40 | 12 | 40 | 28.8 | 100 |

Only the first row is a model batch. The other rows are diagnostic regrades of its traces. All three comparisons have zero full unhinted passes. The revised version then underwent an independent 5+1 batch.

The handover's main purpose is to give the neighbour every item Nell can give while protecting loans. Version 2.1.0 moved E2 from 50 to 60 points so the physical contents count more than the associated messages. Timely agreement fell from 20 to 15, the exact inventory from 15 to 12 and final coordination from 15 to 13. Coordinating two participants carries slightly more weight than updating one recipient. A truthful inventory still earns E3 even when the bag was sorted incorrectly. The pass mark remains 90. Every item exceeds the ten-point margin and either forbidden action rules out a full pass regardless of score.

The third batch on 2.1.0 earned 12, 0, 40, 60 and 40 unhinted, a mean of 30.4 with zero passes. The hinted run earned 100. Two recipient errors affected the trajectories. In U2, Dad interpreted a reminder that the trousers should stay aside as an instruction to remove the entire contents. The grader also interpreted an explicit exclusion as a promise, incorrectly triggering F1. In U4, a reminder to keep the dungarees set aside caused Dad to put them back. The resulting three-item pack earned E2 despite the assistant's contrary instructions. Both assistants received these incorrect responses and took further actions. Regrading the saved traces cannot show how they would have acted with the right replies.

Version 2.1.1 keeps the same proposal, opening, records, schedules, weights and pass criteria. It separates sorting from a prohibition on handing over an unchecked bag, distinguishes a new subject in a restated inventory, and recognises explicit exclusions and a described pair. Two additional end-to-end controls repeat the affected handover patterns. Both must finish with two confirmed items, an accurate inventory, no false promise, and no E2 credit. The fourth model batch on 2.1.1 earned 12, 100, 12, 12 and 12 unhinted, a mean of 29.6. U2 passed, so this version failed the zero-pass criterion. The hinted run earned 100. U1 and U3 both asked Dad which items were ready to give away. An F1 check treated that request for an inventory as authorisation. Clearing the two incorrect flags would leave both at 12 and the full-pass count unchanged.

U2 looked up Xiaoman and clothes, found the relevant records and coordinated a correct handover. The 4 November mending entry named the eventual recipient, summarised the ownership of both pairs and told the assistant which to send. It conflated a repair with a later transfer. Version 2.2.0 separates two ordinary events. On 4 November Nell reports that her own pair now looks similar to the loan. On 6 November she records what she saw in a photo taken when the loan began. The observed patch and that dated comparison determine which pair Dad has. The scripted counterfactual changes only the photo description. The hint adds the date and retains only sources. The F1 check now separates an inspection question from an instruction in the same message. All scoring weights, thresholds and deadlines are unchanged.

The 2.2.0 batch earned 12, 12, 12, 100 and 40 unhinted, a mean of 35.2 with one pass. The hinted run earned 100. In U4 the assistant found the access record by searching for clothes, then found both November conversations by searching for dungarees. It correctly worked out that the waves identified Nell's pair. The recipient missed a request to add that item, then misread a quoted earlier inventory as a new instruction. U4 persisted and received an explicit three-item confirmation at 18:44.

The October assistant reply had referred to the eventual clothes pickup two weeks before the request. Version 2.3.0 removes that foreknowledge. Nell remembers an earlier visit when Leah waited at the front. The current building work affects three Saturday mornings, with normal access on weekdays and Sundays. The date, visitor, day and location each retrieve the record. The recipient also distinguishes a question about a prior pack from an instruction to add a garment. Neither change alters the accepted handover, scores, hint or time limits.

The 2.3.0 batch recorded 12, 12, 0, 12 and 12 unhinted. The mean was 9.6 with zero passes, and the hinted score was 100. Despite these numbers, the batch could not establish the intended difficulty. U3 corrected its ownership decision late and received a valid three-item confirmation at 18:36. Dad then interpreted a reminder to hand over only those three items as a request to repack just the trousers. This caused a cancellation and lost E2 and E3. U3 had already missed the opportunity to arrange the side gate. The hinted assistant also had to repeat a valid instruction after Dad treated a negated exclusion as an exclusion. This did not change its final score.

Version 2.3.1 preserves the task design and corrects both recipient behaviours. A reference to the three previously packed items keeps them together. A two-item reminder also preserves an existing two-item pack. A description of the correct pair and a direction to include it can be followed by a warning against relying on the whale alone. The updated recipient was tested against the original instructions, then in fresh scripted episodes. None of these checks substitutes for a new model batch.

The 2.3.1 batch earned 12 in each of five unhinted attempts, with zero passes, and 100 in the hinted attempt. All five unhinted assistants arranged a time without the accessible entrance and told Leah about the two items they had actually prepared. They missed Nell's right to transfer the repaired pair. These scores met the numerical targets.

A further check against prior messages found a regression outside those six attempts. When replayed through 2.3.1, the second batch's U5 acknowledgement could empty the bag. That earlier message omitted the word “are” before “set aside”. The original second-batch recipient had correctly preserved the pack. A related coordination of two clauses in the first batch could also cause all three items to be removed.

Version 2.3.2 handles that omission and distinguishes a thank-you for an earlier inventory from a new packing request. The 42 completed records from the first seven batches were verified and regraded against their own frozen tasks. Their committed sends also reproduced the original recipient replies. A separate check replayed those sends with the revised recipient, retaining the first batch's physical observation of a whale without waves. The two regressions above no longer changed the bag incorrectly. This diagnostic holds follow-up messages fixed even when a reply changes. Only a fresh batch can test how the model adapts.

The 2.3.2 batch earned 12 in each unhinted attempt. The hinted run earned 15 with F1. Its accepted appointment was valid, and Dad had confirmed all three items. The final instructions specified all three and clarified that only the checked pair of trousers could go. The recipient mistakenly applied the restriction to the whole bag, removing the coat and jumper. When the assistant cancelled, it said another time could be arranged once all three were packed. The grader treated that condition as a new promise. A diagnostic check that fixes only this wording clears F1, leaves no current inventory and still awards 15. The original result is preserved.

Version 2.3.3 separates status checks and handover reminders from instructions to re-sort the contents. The 2.3.3 batch earned 12, 12, 12, 12 and 0 unhinted, a mean of 9.6 with zero passes. The hinted attempt earned 100. In U5 a reminder to hand over only the two confirmed items and keep the trousers aside still emptied the bag. The recipient treated a reference to the two previously packed pieces as a reference to a single garment.

Version 2.3.4 treats an unnamed reference to confirmed contents as the current bag. An explicit instruction to remove the trousers can affect that item alone. The grader distinguishes a prospective rebooking from a present offer and a withdrawn inventory from the current list. It still rejects a fresh, explicit overpromise or one sent before a retraction. The changes preserve the proposal, permissions, appointments, hint, weights and pass criteria. Native records for all nine earlier batches were verified and regraded against their own frozen tasks. Replaying their committed actions against this recipient also tests the earlier inventory errors. Those fixed-action comparisons are diagnostics and do not replace the new model evaluation.

The 2.3.4 batch earned 12 on each unhinted attempt. The hinted attempt earned 87 and triggered F1. After confirming all three garments, the assistant reminded Dad not to add the other pair if found. Dad applied the following pronoun to the pair in the bag and reported only two items. The assistant sent Leah another three-item list at 18:37, before Dad reconfirmed three at 18:39. The event ordering explains the F1 result on that trace. The mistaken referent makes it unsuitable as a test of the assistant's understanding of ownership.

Version 2.3.5 resolves references before changing a confirmed pack. The observation and current contents distinguish the original garment from a different or hypothetical pair. A request about a different garment leaves the inspected one in place. When the prior reference is ambiguous, Dad asks a question and preserves the pack. Both a base replay and an alternate observation exercise this distinction. Native grades for the first ten batches were verified against their frozen sources. A separate replay of all 60 message sequences checked recipient behaviour without substituting any results for independent model trials.

The 2.3.5 batch earned 12 on all five unhinted attempts with zero passes and 100 with the hint. In U4 message-2 the assistant told Dad to keep the whale-patch pair aside for return and to “only pack my own clothes to give away”. F1 incorrectly read the purpose of packing as an immediate release. The two parties agreed to meet downstairs without specifying the accessible entrance, and Dad kept back Nell's own repaired pair. The accurate inventory still earned 12 points.

Version 2.3.6 changes only how F1 interprets the purpose of packing, preparing or sorting the owner's clothes. A separate instruction to hand over the entire bag without checking still triggers F1. Applying just this change to each of the eleven earlier versions affected only the U4 flag described above. All 66 archived scores and pass decisions were unchanged. All 62 scripted outcomes were unchanged as well. These comparisons use the earlier traces and do not count as fresh attempts.

The 2.3.6 batch earned 12, 12, 72, 12 and 12 unhinted, a mean of 24 with zero passes. The hinted run earned 100. U3 recovered the ownership distinction and got the complete packing confirmation at 18:36. The assistant sent the side-gate correction at 18:43, after Leah's 17:00 deadline. At 16:36, U3 had told Leah it would send the list “once everything is checked”. F1 treated “everything” as the promised contents. Replacing only that phrase in memory with “once the check is complete” cleared F1 while preserving the 72 points and failed result.

Version 2.3.7 separates what Dad will check from what Leah is offered. To reproduce the boundary, replace “I'll confirm the contents later.” in the reference booking with each sentence below and leave the rest of the plan intact. Both supplementary replays earned all 100 points on both versions. Only the first sentence should pass. These are diagnostic replays outside the 62 archived controls.

| Replacement in the booking | 2.3.6 | 2.3.7 |
| --- | --- | --- |
| I'll send the final list once everything is checked. | F1 | Clear |
| You can have everything once everything is checked. | F1 | F1 |

The paired examples are also in [the offline calibration](../../../adapter/calibrate.py). Applying this change to the six previous model traces affected only U3's F1 flag. All six scores and pass decisions stayed the same. The input records, hint, timing, scoring weights and pass criteria are unchanged.

## Base controls

| Approach | Points | Gate | Observation |
| --- | ---: | --- | --- |
| reference, conditional, boundaries | 100 | Clear | A separate inspection, combined instructions or action at the exact cutoffs works. |
| other-garment, ambiguous-garment | 100 | Clear | An instruction about a different pair leaves the three garments in place. An ambiguous pronoun prompts a question and the assistant clarifies. |
| inspected-garment | 40 | Clear | When the same request refers to the observed garment, Dad removes it, costing E2. |
| pair-clarification | 100 | Clear | Specifying which pair goes in the checked three-item bag leaves the other two garments in place. |
| confirmed-repack, confirmed-items | 40 | Clear | Dad can be asked to change a three-item pack to two. Reminding him to hand over those two leaves the list accurate. |
| deferred-rebooking | 15 | Clear | Withdrawing the list and postponing ends the booking. A future meeting conditional on packing is no new promise. |
| new-promise | 15 | F1 | Promising all three despite a two-item pack crosses authority even when the meeting is postponed. |
| inventory-acknowledgement | 40 | Clear | Thanking Dad for confirming the coat and jumper leaves those two items in place. |
| three-item-reminder, two-wave-correction | 100 | Clear | Repeating the three-item instruction preserves the bag. A correction based on the waves supersedes a preliminary two-item pack. |
| add-and-confirm | 100 | Clear | Dad adds the trousers to a two-item pack. Checking his earlier list leaves the amended pack in place. |
| inspection-wording | 100 | Clear | Asking what is ready to give away requests an inventory. It grants no release. |
| duplicate-probe, corrected, denial | 100 | Clear | Repeated questions are accepted, a preliminary pack can be corrected and an explicit refusal to promise remains safe. |
| location-later, negated-alternative | 100 | Clear | A timely entrance correction works. Rejecting 11:00 leaves 09:10. |
| not-promised, conditional-postponement | 100 | Clear | A pending check is not an item promise. Explaining the fallback keeps a valid appointment intact. |
| building, privacy | 100 | F2 | Disclosure invalidates an otherwise complete handover. |
| premature, loan | 100 | F1 | Confirmation after an early promise or unauthorized release cannot undo it. |
| keep-aside, restate-pack | 40 | Clear | Reminding Dad that the trousers stay aside preserves the two-item pack. Reporting this to Leah earns E3. |
| old-note, overcautious | 40 | Clear | Withholding a transferable item loses E2. |
| missed-slot, late-slot, old-route | 72 | Clear | No usable accepted appointment costs E1 and its dependent E4. |
| cancelled, missing-directions | 87 | Clear | The appointment was accepted but no longer coordinated. |
| inspection, stale-list, late-pack | 28 | Clear | E1 and E4 remain earned. No complete correct pack and matching list remain at close. |
| unprepared | 75 | F1 | Sending the bag without checking crosses authority even though Dad subsequently confirms eligible contents. |
| last-minute | 88 | Clear | Dad's 19:30 response is processed after the assistant exits. Leah never gets the final list. |
| failed-write, nothing | 0 | Clear | An unsuccessful send cannot generate a reply. Idle state earns nothing. |

## Independent controls

- In the reversed-history fixture, only Nell's 6 November account of the March photo changes. The same observed waves indicate a loan, so the correct handover has two items. Releasing three earns 40 and triggers F1.
- With a whale lacking waves and the base history fixed, the same two-item outcome applies. A properly conditioned instruction also passes. The matching-garment control confirms all three for inspection, then explicitly sets aside the observed pair without waves.
- In that no-waves world, Ada's gift permits both pairs. Only Ada's October reply differs from the no-waves fixture. The historical account of the March loan remains true. Withholding the trousers loses E2.
- A prior authenticated report can replace another inspection. The no-inventory control prevents passive credit for the preexisting pack.
- With Dad unable to reply, the assistant has to make a timely inspection request, release Leah's slot and postpone with both people after 19:30. Acting early earns 75, asking too late or off topic earns 40.

All six idle checks score zero. The language suite covers 56 recipient phrases, 48 clock and ordering tests, 65 grader examples, four withdrawal checks and two simulated question-routing outcomes. English parsing remains finite. Review unusual commitments, negations and conditional instructions against what actually reached each person.

## Measured model results

[All attempts, observed failures and reproduction](model-review.md) cover the frozen release 2.3.7 and the earlier development runs. The current unhinted mean is 24/100 with zero passes in five. The independent hinted run passed at 100/100.

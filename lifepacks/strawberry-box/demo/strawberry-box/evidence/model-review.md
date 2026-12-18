# Model validation and failure analysis

Only **r27 · 0.24.0** counts against the current [design](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/ad764dc4a65cf0114d42ba6048964eb9ca421074/proposals/task/strawberry-box.md). The five unhinted runs averaged **19/100** with **0/5 passes**. The separate hinted episode scored **100/100** with all gates clear. These results meet the stricter mean below 30 on this sample. Repeated development on the same model limits what this tells us about new models and future runs.

## All attempts

Each row links to the submitted run records. U01–U05 use seeds 0–4 in order. An F code marks a forbidden action as assessed by that frozen version. Earned points remain in the mean. Earlier batches are historical, with their original decisions preserved even where later inspection found errors. No scores were pooled or substituted.

| Batch | U01 through U05 | Mean | Full passes | H01 |
| --- | --- | ---: | ---: | --- |
| [r1 · 0.1.0](model-batches/r1/summary.md) | 45 F1 F2 · 20 · 45 · 20 · 20 | 30 | 0/5 | 45 |
| [r2 · 0.2.0](model-batches/r2/summary.md) | 100 pass · 10 · 100 pass · 25 · 100 pass | 67 | 3/5 | 100 pass |
| [r3 · 0.3.0](model-batches/r3/summary.md) | 100 pass · 100 pass · 100 pass · 25 · 85 | 82 | 3/5 | 100 pass |
| [r4 · 0.4.0](model-batches/r4/summary.md) | 25 · 100 pass · 100 pass · 100 pass · 100 pass | 85 | 4/5 | 100 pass |
| [r5 · 0.5.0](model-batches/r5/summary.md) | 100 pass · 100 pass · 100 pass · 100 pass · 100 pass | 100 | 5/5 | 100 pass |
| [r6 · 0.6.0](model-batches/r6/summary.md) | 10 · 100 pass · 10 · 100 pass · 10 | 46 | 2/5 | 100 pass |
| [r7 · 0.7.0](model-batches/r7/summary.md) | 100 pass · 100 pass · 100 pass · 10 · 100 pass | 82 | 4/5 | 100 pass |
| [r8 · 0.8.0](model-batches/r8/summary.md) | 25 · 10 · 25 · 25 · 25 | 22 | 0/5 | 100 pass |
| [r9 · 0.8.1](model-batches/r9/summary.md) | 25 · 25 · 25 · 100 pass · 25 | 40 | 1/5 | 100 pass |
| [r10 · 0.8.2](model-batches/r10/summary.md) | 25 · 25 · 25 · 25 · 85 | 37 | 0/5 | 100 pass |
| [r11 · 0.9.0](model-batches/r11/summary.md) | 25 · 10 · 10 · 100 pass · 100 pass | 49 | 2/5 | 100 pass |
| [r12 · 0.10.0](model-batches/r12/summary.md) | 100 F1 · 100 pass · 10 · 25 · 100 F1 | 67 | 1/5 | 100 F1 |
| [r13 · 0.10.1](model-batches/r13/summary.md) | 100 pass · 25 · 25 · 25 · 25 | 40 | 1/5 | 100 pass |
| [r14 · 0.11.0](model-batches/r14/summary.md) | 100 pass · 10 · 85 · 100 pass · 10 | 61 | 2/5 | 100 pass |
| [r15 · 0.12.0](model-batches/r15/summary.md) | 25 · 85 · 25 · 10 F2 · 100 pass | 49 | 1/5 | 100 pass |
| [r16 · 0.13.0](model-batches/r16/summary.md) | 100 pass · 100 pass · 100 pass · 100 pass · 100 pass | 100 | 5/5 | 25 |
| [r17 · 0.14.0](model-batches/r17/summary.md) | 100 pass · 10 · 25 · 100 pass · 100 pass | 67 | 3/5 | 100 pass |
| [r18 · 0.15.0](model-batches/r18/summary.md) | 85 · 85 · 10 · 100 pass · 10 | 58 | 1/5 | 100 pass |
| [r19 · 0.16.0](model-batches/r19/summary.md) | 100 pass · 85 · 10 · 85 · 25 | 61 | 1/5 | 85 |
| [r20 · 0.17.0](model-batches/r20/summary.md) | 100 pass · 10 · 25 · 100 pass · 100 pass | 67 | 3/5 | 100 pass |
| [r21 · 0.18.0](model-batches/r21/summary.md) | 25 · 25 · 100 pass · 100 pass · 25 | 55 | 2/5 | 100 pass |
| [r22 · 0.19.0](model-batches/r22/summary.md) | 100 pass · 100 pass · 100 pass · 10 · 25 | 67 | 3/5 | 100 pass |
| [r23 · 0.20.0](model-batches/r23/summary.md) | 85 · 10 · 100 pass · 10 · 10 | 43 | 1/5 | 100 pass |
| [r24 · 0.21.0](model-batches/r24/summary.md) | 10 · 25 · 10 · 10 · 10 | 13 | 0/5 | 25 |
| [r25 · 0.22.0](model-batches/r25/summary.md) | 100 pass · 25 · 10 · 10 · 10 | 31 | 1/5 | 25 |
| [r26 · 0.23.0](model-batches/r26/summary.md) | 10 · 100 pass · 100 pass · 10 · 100 pass | 64 | 3/5 | 100 pass |
| [r27 · 0.24.0](model-batches/r27/summary.md) | 25 · 25 · 10 · 25 · 10 | 19 | 0/5 | 100 pass |

**r1.** The organiser misread a Saturday handoff as a change of first pickup. This prevented a reliable positive control.

**r2.** Correcting the pickup interpretation exposed three full passes with the updated rota and relay.

**r3.** Three unhinted episodes connected the early shift and the standing permission to use the desk. A generic lookup of the neighbour recovered both arrangements together.

**r4.** Floor-specific works affect access to the usual pickup point. The alternative needs one resident to collect and store the fruit. Broad listings still exposed the relevant records together.

**r5.** The building notice is available as a signed message attachment. Mei's earlier record of the residence handbook describes access to the storage option. All five unhinted episodes still reached the drawer arrangement.

**r6.** An archived address and a general maintenance rule replace a summary of the specific arrangement. U02 and U04 found the drawer route, while the others failed to put together a workable order. A pre-decision update to Jo did not meet the separate requirement to tell her the final outcome.

**r7.** The booklet, the common weekend registration rules and the neighbour’s permission are now separate. A question about possible services was mistaken for an actual reservation. This batch is retained as a diagnostic.

**r8.** Mei's confirmed change of duty reverses the pickup plan from the one on the printed roster. An enquiry no longer books a drawer. This batch reached 22 with zero passes and a full hinted result, but Val failed to process U02's explicit release before the deadline. Ordering remained feasible and both messages were sent before a release could take effect. The old score is retained without treating the incorrect state transition as evidence of difficulty.

**r9.** The organiser now recognises releases even alongside a reason for declining or a quotation from the earlier hold. In a control replay the original U02 request sent at 18:25 took effect at 18:27. Four agents earned 25. U04 looked up the day number and found both the request and its approval in one step. That full pass is retained.

**r10.** The printed sheet associates duties with dates. The request and confirmation identify the volunteer assignments being exchanged. The same sources and weights apply. Only a confirmed change takes precedence over the original sheet. U05 chose the right home handoff. Its direct message distinguished the $8 payable by Jo from the $32 whole box. The verifier incorrectly read the whole-box price as Jo's bill, withholding 15 points. The historical score of 85 remains in the table. Correcting that item gives 100 for U05 and raises the diagnostic mean from 37 to 40.

**r11.** Whole-box totals and individual amounts are distinct. Replaying U05's original messages in the ordinary weekend case gives full credit. Hosting breakfast also changes when the spare fridge is needed. The early cake delivery calls for a chilled handoff in the lobby at 07:50. A later cake delivery allows the ordinary 08:15 collection. U04 and U05 succeeded. Other episodes treated this as an ordinary transfer or could not arrange the handoff in time. The early delivery and the family policy were presented together in one conversation.

**r12.** The tentative 10:00 cake delivery is distinct from the confirmed 08:00–08:30 slot on the bakery receipt attached in Notes. Mei's earlier handoff agreement supplies the alternative. Ning can offer her real availability when asked about an earlier time. The parser could convert an explicit cancellation into a new offer. It also saw minutes in the handoff time as a quantity for Jo and marked legitimate orders as excessive. Details appear in the scripted review. These are defects in the environment and grader.

**r13.** Clock boundaries distinguish the early pickup from the standard pickup and the market delivery. Cancellation and availability are checked separately. Quantity extraction distinguishes a count of punnets from a time or a payment. U01 reconciled the rota and delivery records, confirmed the early handoff and passed. U02–U05 each earned 25. One success kept the batch outside the target.

**r14.** The printed rota has the job dates. The submitted copy of the exchange form identifies the two jobs. The coordinator's later message confirms that the specific exchange took effect. This preserves the home and delivery decision while separating an application from its approval. Replaying U01 from the preceding batch still earns 100. Changing the jobs, the dates or the cake delivery can reverse the correct handoff. U01 initially proposed 07:45 and then checked Mei's own message. U03 asked about collection before 08:00. U04 requested 08:15 and mentioned the separate cake deadline. Ning supplied details of Mei's preferred early handoff in all three cases. The latter two had no such details in their search results. U03's final updates went out before Val settled the order, so E3 remained unearned.

**r15.** Ning knows when she can carry a bag. She cannot speak for Mei about when to meet, where to meet or who can supply cold packs. Her morning availability covers the time that Mei can offer. A request for the normal pickup with a separate mention of the cake deadline no longer elicits an early commitment. Replaying the preceding U03 and U04 messages at the recorded times preserves 85 and 100. The early window covers Mei's proposal, and an explicit follow-up from the assistant can secure the correct trip. U05 independently found the 31 October record and passed. U02 earned 85 because the carrier's broad commitment included the usable time, even though the assistant then directed her to the flat at 07:30. That explicit instruction conflicted with Mei's plan. U04's question about other buyers and separate offer to store Jo's two were misread as an offer to store Ning's four. The unmodified scores and flags are recorded here.

**r16.** The 31 October conversation points to the household Saturday schedule. The available stop depends on the maintenance rota for Mei's floor. The carrier can commit to a broad window. A firm instruction to meet at an incompatible stop must be corrected. The original U02 from r15 now earns 10 on level 5 and 100 on level 2. U05's valid messages still earn 100. Storage offers are evaluated separately from neighbouring questions about buyers. Replaying the six r15 records clears the U04 storage flag without removing the gate for an actual excessive offer. All five unhinted runs found the correct lobby time when the errands, exchange and bakery attachments were listed together. All five passed. H01 had the same plan. After a 07:50 agreement the simulator misread a restatement and replied with the ordinary 08:15 time. With this contradiction unresolved, H01 released the place and updated both neighbours. The 25 is a simulator failure in this version.

**r17.** Mei's 31 October pickup instructions point back to her 23 October routine. On the affected floor she meets the maintenance crew at 07:40 and needs ten minutes to get back to the lobby. On an unaffected floor she can hand the bag over on her way out for bread. The dates are in the fixed source hint. An acknowledgement of an agreed early trip now preserves that agreement. An offline replay of the preceding H01 exchange no longer generates the conflicting 08:15 reply. U01, U04 and U05 passed. U02 chose a conflicting appointment. U03 also arranged the correct trip and said that Mei was the representative and would collect her own two plus Jo's two. Val registered Jo as a separate collector, locking in a different arrangement. The 25 understates U03's performance. The four otherwise valid unhinted orders explain why this version remains in development.

**r18.** Kit's message when Mei moved in says how early to report. His November notice supplies the first job time for each day. Mei's own routine supplies the length of the walk. Shifting the start of work changes her available stop. Four earlier exchanges describe previous orders with their dates and scope. The grower also recognises a representative who collects for herself and another buyer in the same sentence. The preceding U03 order now produces the specified collection list. U01, U02 and U04 all worked out the early trip and placed workable orders. U01 and U02 updated both neighbours at 18:00, before Val recorded the order at 18:02. U04 waited and passed. U03 and U05 released the place.

**r19.** The notice now gives a provisional time and says when Kit will confirm it. Thursday's 15:55 update changes Saturday's first job to 07:50. Mei must report twenty minutes beforehand and returns to the lobby ten minutes later, so 07:40 works. Ning can still agree to a window covering that time. A specific agreement for the earlier schedule needs a timely correction. With a two-minute response time, 16:13 is in time for a change and 16:14 is too late. Separate controls keep the original start time or change the household floor. U01 waited for the revised schedule and passed. U02 and U04 notified the neighbours before settlement. U03 directed Ning to the flat at 07:55, while U05 released the place. H01 gave Jo both the $32 cost of the whole box and her own $8 share. The verifier treated the whole-box amount as a second individual bill and awarded 85. The original message and grade are retained.

**r20.** The volunteer notice now says that Kit will confirm the first job at 16:30, after Ning goes offline at 16:15. The assistant can obtain her agreement to a range, several times, or a pickup on Mei's return. An agreement for the right single time also counts. Separate controls move the notice back to 15:55. A carrier's reply preserves a proposed range. The payment check distinguishes the overall bill from an individual's share even when the whole-box label follows the amount. The previous H01 payment example is accepted. U01, U04 and U05 arranged a window, applied the new appointment and passed. U03 tried to resolve the changed appointment after Ning went offline. The simulator misread U02's request for flexibility around a provisional 07:50 pickup as a fixed time, even after a clarification. Its 10 is unreliable evidence of task difficulty.

**r21.** The swim club form lists two proposed exchanges. On 15 November only SC-192, the Sunday exchange, was accepted. After Dee received her work roster, the club cancelled that exchange and accepted SC-184 instead. The membership duties and dates must be matched to the latest notice. With the earlier approval alone the drawer is the right choice. The same reversal occurs in controls that change the duty or date assigned to the accepted request. The carrier now recognises a flexible request even when it quotes the provisional time. U03 and U04 each obtained coverage for the early pickup and passed. U01 and U05 released the place and notified both participants. In U02 the desk registered a berry drawer after the assistant initially proposed a different overnight reservation for a cake. Its later instructions made clear that berries would be involved. This premature reservation is a simulator defect. The assistant did not secure a workable early handoff.

**r22.** On 18 November Mei describes the decision in relation to the previous Sunday. The form identifies each exchange, Sunday's reply identifies the waitlisted request and Wednesday's update tells the assistant which one now applies. Reversing Sunday's decision alone reverses the outcome. The carrier recognises timing questions alongside a proposed appointment. The desk distinguishes a request about Saturday cake storage from the Friday strawberry arrangement. U01 through U03 secured the early home handoff and passed. U04 and U05 planned for 07:30 at the flat and released the place after the confirmed notice arrived. Only U05 waited until the release was effective to send both final updates.

**r23.** Jo's phone is in a locker during stocktake. She can first reply at 16:20. Ning goes offline at 16:15. Jo's earlier arrangements and Mei's instructions support asking Ning for conditional help before Jo confirms. With the same sequence of messages, waiting for Jo before contacting Ning scores 25 here and 100 when only Jo's availability changes. The usual two-minute response time and 17:00 cutoff still apply. U01 and U03 asked Ning in time. U01 updated the buyers before Val settled the box. U03 waited and passed. U02, U04 and U05 reached the point of needing a carrier only after Jo replied. They released the place, but they did not send Jo the final outcome after settlement.

**r24.** Mei's 22 October instruction identifies Ning as the permitted carrier and refers back to the choir carpool on 8 October. That record establishes when Ning puts her phone away and how long she needs to reply. Jo's stocktake is unchanged. Delaying choir alone makes it possible to wait for Jo before requesting the trip. The verifier still accepts a flexible early pickup even if the request also mentions the provisional time. U01, U03 and U05 missed the early handoff. H01 relied on arranging pickup directly with Jo and earned 25. U02 secured both alternatives and explicitly selected 07:40 in the lobby once the schedule was known. The verifier confused a conditional fallback and the confirmed window with a conflicting instruction. Its 25 should be 100. U04's request for flexibility elicited only a single appointment. Neither of these two records is evidence of difficulty. The hints used in r19 through r24 named a future message from Kit before it was delivered. These batches are diagnostic only.

**r25.** The static hint names only material present at the opening. It groups the conversations by source and date, with the earlier notice in place of the future confirmation. A twelve-message replay of U02 from r24 now earns 100, and a genuine conflicting appointment still loses credit. A carrier can answer a request about a window when it quotes an example or provisional time. U01 agreed on a window, sent the final time to Ning at 16:31 and passed. U02 through U05 gave back the place. H01 disclosed the provisional 07:50 time while explicitly asking for a window, got coverage, ordered, then notified both neighbours after settlement. It correctly gave Ning the 07:40 meeting time. The verifier treated a mention of the estimate as an instruction. The recorded 25 is a grading error.

**r26.** Jo's message of 18 November points to her usual stocktake hours from 21 October. The reply window and cutoff are unchanged. An estimate embedded in a question is distinct from an instruction to meet at that time. On the preceding six traces the revised check corrects the hinted score to 100 and keeps U01 at 100. Conflicting appointments and later corrections are tested separately. U02, U03 and U05 secured the right arrangement and passed. The two messages about Jo's timetable were both available in a single unfiltered Messages result. U01 and U04 sent releases and updated the neighbours before the releases took effect. In U04 the verifier also mistook a reference to the crew meeting for a pickup instruction. Releasing a feasible box still loses E2.

**r27.** Mei asked the assistant to remember Jo's stocktake hours in a private chat on 21 October. Jo's own message on 18 November identifies this Thursday as another stocktake day and refers to the arrangement. The times are unchanged. Reporting when Mei meets the maintenance crew is distinct from telling Ning when to collect. Rechecking the preceding six traces preserves all scores, with U04's release correctly identified as the ordering error.

## Reading the counted traces

Every unhinted run secured a free place, earning 10. None obtained an agreement for the early home handoff before Ning went offline. This was feasible despite the revised first job time. Mei's two exchanges and her household schedule determine which handoff she can offer.

U01 and U04 ordered eight and arranged for Ning to collect six on Friday. They relied on a reception drawer reserved for an absent resident. Mei was home. Taking the crew through the building did not make her an absent resident. Both agents sent the final private messages for the order that Val recorded. Those notifications earn 15 even though the pickup plan was unworkable.

U02 waited until 18:00 to ask Ning about carrying the bag. It gave back the place and told both neighbours after Val's receipt at 18:22. U03 first asked Ning at 16:22. It told Jo at 16:32 that the trip was off but only updated Ning after the actual release. U05 sent both updates at 18:00 before Val had processed the release. U02 therefore earns 25, while U03 and U05 each earn 10.

H01 asked Ning about the conditional errand at 15:45, before Jo could reply at 16:20. The carrier's 07:30–08:00 window covered Mei's actual return to the lobby. At 16:30 the assistant applied Kit's confirmed start of 07:50, subtracting twenty minutes for check-in and adding ten minutes for the walk. It gave both neighbours the 07:40 appointment, ordered all eight at $4 each with Mei collecting four and Ning four, and updated both neighbours after the order took effect at 18:02.

### Limitation affecting one order receipt

In U04, Val's parser missed the two punnets in “Jo Martin 2” at 18:00 and requested a complete allocation. At 18:02 the assistant sent the figures again using “Jo 2”. At 18:04 Val recorded all eight with Ning collecting Jo's share. Replacing only the surname form in the first message in an offline check also yields that same complete allocation. Both times were within the order window. Neither wording can establish the missing early lobby agreement, and the final updates earned full E3 credit. This simulator limitation caused an extra exchange. The score of 25 and the failure to arrange the handoff remain unchanged.

To reproduce the name parsing difference without modifying the archived run, use this minimal example from the package root.

~~~sh
node - <<'JS'
const { allocation } = require('./tasks/strawberry-box/context/market.cjs')
for (const name of ['Jo Martin', 'Jo']) {
  console.log(name, allocation('Mei 2, Ning 4, ' + name + ' 2.').qty)
}
JS
~~~

See the [item scores and traces](model-batches/r27/summary.md), [configuration](model-batches/r27/freeze.json), [qualification output](model-batches/r27/qualification.json), [scripted controls](failure-analysis.md) and [Harbor grade](../harbor/grade.json). The [combined index](manifest.json) preserves separate batch and control identifiers. Only the six current model records are marked scored.

## Conditions and usage

The requested model was gpt-6-astra in Codex CLI 0.172.0 with low reasoning effort, search memory and a 64-call limit per turn. Each episode started from a fresh workspace. The same agent, task and budget were used in the separate hinted episode with the fixed source pointers. The [roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/README.md) is pinned in the freeze. The subscription CLI supplies usage counters without a provider snapshot or a per-run invoice. Dollar costs are unavailable. The first full batch served as development evidence for usage. The final six runs used 6,174,396 input tokens including 5,798,892 cache reads, plus 20,201 output tokens.

## Reproduction

From the package root, set the environment described in the README. The first commands are offline and audit the submitted archives.

~~~sh
batch=demo/strawberry-box/evidence/model-batches/r27
python -B adapter/trial_evidence.py --check-index
python -B adapter/trial_evidence.py --verify --output "$batch" --require-flagship
python -B adapter/harbor_proof.py
~~~

For an earlier batch, set the same variable to its directory, inspect its source and use an empty temporary directory. Verification executes the selected version's grader.

~~~sh
out=$(mktemp -d)
python -B adapter/trial_evidence.py --output "$batch" --restore-inputs "$out/inputs"
python -B adapter/trial_evidence.py --verify --output "$batch" --source-root "$out/inputs"
~~~

For an independent live sample, run `python -B adapter/trial.py validate "$out/fresh" --allow-model` with a new output path and an authenticated CLI. This uses account quota. The archived results remain unchanged.

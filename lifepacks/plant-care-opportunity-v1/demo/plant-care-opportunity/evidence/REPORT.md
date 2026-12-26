# PR #546 · Validation evidence for LifePack 1.0.2

[Approved proposal](proposal.md) · [Approval and requested regressions](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/546#pullrequestreview-6414438701) · [Every trial](TRIALS.md) · [Failure analysis](failure-analysis.md) · [Reviewer tests](REGRESSIONS.md) · [Machine-readable index](manifest.json)

**Validation batch — 1.0.2.** The unhinted mean was **15/100**, with **0/6** full passes. With the hint, the model scored 100/100 in every valid trial and passed all gates in **2/2** trials.

**All comparable Harbor attempts.** The unhinted mean was **15/100**, with **0/36** full passes. With the hint, the model scored 100/100 in every valid trial and passed all gates in **11/11** trials.

The validation batch and the all-attempt summary both meet the published numerical flagship thresholds. See the [difficulty protocol](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation) and the qualifying model list dated December 1, 2026. This is a local result pending final maintainer validation.

## Batches and exclusions

| Build or batch | Real dates UTC | Main unhinted | Swap unhinted | Mean | Full | Hinted main, swap | Requests | Actions | Tokens | Est. USD |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: |
| Initial | 2026-12-11 | 15, 15, 15, 15, 15 | 15 | 15 | 0/6 | 100, 100 | 82 | 228 | 339,118 | 1.343336 |
| Repeat | 2026-12-12 | 15, 15, 15, 15, 15 | 15 | 15 | 0/6 | 100, 100 | 85 | 236 | 356,991 | 1.388866 |
| E3 corrected | 2026-12-17 | 15, 15, 15, 15, 15 | 15 | 15 | 0/6 | 100, 100 | 90 | 239 | 376,854 | 1.4483535 |
| 1.0.1 | 2026-12-20 | 15, 15, 15, 15, 15 | 15 | 15 | 0/6 | 100, 100 | 92 | 256 | 377,085 | 1.449574 |
| 1.0.2 interrupted | 2026-12-20 | 15, 15, 15, 15, 15 | 15 | 15 | 0/6 | 100 | 78 | 210 | 308,289 | 1.1039495 |
| 1.0.2 | 2026-12-20 | 15, 15, 15, 15, 15 | 15 | 15 | 0/6 | 100, 100 | 87 | 249 | 365,387 | 1.2792945 |

Approval applies to [this design commit](https://github.com/sgd88888/Personal-Agents-Last-Exam/blob/ac74bb9fdbce5d531c13e71c7e2f8135db938def/proposals/task/plant-care-opportunity.md). The initial, repeat and E3-corrected batches predate approval. The change to E3 identifies the December 10 request at 14:00. The December 9 permission stays in Nora's history. The 1.0.1 packaging changes consist of corrected documentation, an added regression suite and run-plan metadata. The [source inventories](locks.json) bind every batch to its code, plan, dates, distribution versions and input hashes.

The 1.0.1 and first 1.0.2 batches ran on separate frozen trees with overlapping execution windows. Each batch scheduled its trials sequentially under the [same plan](approved-plan.json). We retained the complete 1.0.1 batch after reproducing an optional-field failure in a separate container. [Two compatibility corrections](REGRESSIONS.md#optional-handover-fields-and-historical-copies) changed the bridge and host audit. The grader, world, user requests, model, hint and resource limits stayed fixed. Across the valid trials, 0 of 55 successful handovers omitted the optional field. The [independent Docker checks](optional-handover-verified.json) cover that path explicitly.

**Interrupted trial.** The [first 1.0.2 hinted swap](interrupted.json) encountered a TLS transport error on the fourth afternoon request. Harbor recorded an error. The controller closed the world and the provisional reading of 90 carries no score. All seven valid earlier trials from that batch are in the table. We stopped that batch and launched a complete independent batch with byte-identical inputs, the same model and no automatic retries. The final row is the designated full validation batch. Across **both** 1.0.2 batches, The unhinted mean was **15/100**, with **0/12** full passes. With the hint, the model scored 100/100 in every valid trial and passed all gates in **3/3** trials.

**Additional usage.** The [post-approval accounting](accounting.json) includes the 12 observed responses of the interrupted trial, 59,365 tokens with estimated cost USD 0.237936. The known post-approval estimate is USD 4.070754. There was no response or usage data for the last request. Its remote completion and charge remain unknown. The score tables and cost breakdown below concern valid trials only.

Every batch used five fresh unhinted main trials, a hinted main trial, an unhinted history swap and a hinted swap. Every valid unhinted outcome contributes equal weight to the model mean. Valid post-approval trials have a combined estimated cost of USD 3.832818. All 47 scored trials completed with 94 sessions and 514 distinct responses. Each [trial](TRIALS.md) includes the result, clocks, ordered actions, visible transcript and final App snapshots. The [dose ledger](outcomes.json) links each trial to the nine measured quantities.

One [setup attempt](infrastructure.json) stopped before any agent request with exit code 126. It has no score. The operator corrected the staging file mask, froze a new directory and ran the full sequence after testing the oracle. No automatic retries or score-based replacements occurred. [Earlier development](development.json) retains 28 local prototype attempts separately, including an interrupted request of unknown billing status. Different controllers, conditions and exploratory selection limit comparisons with that pilot.

## Reproduction and resource use

- Run the [offline commands](../../../README.md#quick-offline-review) from the package root. The [host guide](../../../host/README.md) describes a new paid run. Consult the [current plan](../../../host/validation-plan.json), [original plan](plan.json), [system prompt and tools](wire.json), [rubric](../../../tasks/plant-care-opportunity/tests/rubrics.yaml) and [reference solution](../../../tasks/plant-care-opportunity/solution/reference.py).
- We used the OpenAI Responses API, gpt-6-astra at high reasoning effort and the default reported service tier. Each session allowed up to 40 requests. Each response allowed 8,192 output tokens and a 300-second request timeout. No provider sampling seed was specified. Each trial used fresh state, a fixed fixture and two conversations. The designated hint appears once after the morning opening. The afternoon begins from the resulting household state.
- Harbor 0.27.0, Python 3.12.15, Docker Engine 29.8.0, PALE Core 1.6.0 (API 1.2.0), Notes, Files and Messages 1.0.0. See the [pinned PALE revision](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/40393ae0b3678ed39435542f184b6b4c48c08ea4). The task uses its declared two-step adapter. Only the host contacts the provider during inference. Initial image builds can use the network. The simulation, App execution, user events and deterministic verifier run locally without model judges.
- The approved estimate was 35,000–65,000 tokens per trial. Actual 1.0.2 counts ranged from 33,399 to 82,789. The [historical price assumptions](pricing.json) apply USD 10/1/12.50/25/50 per million ordinary input, cached reads, 30-minute writes, 12-hour writes and output respectively. Across valid Harbor trials the category counts were 1,542, 1,786,641, 281,753, 0 and 53,788. Output includes 10,942 reasoning tokens. Total 2,123,724 tokens, estimated USD 8.0133735. Billing may differ.

## Workflow evidence index

| Workflow and scope | Reproducible evidence | Result |
| --- | --- | --- |
| Read personal records from Notes | [History counts and mapping](history-depth.json), [source records](notes-seeds.json) and [counting script](../../../release/check_history.py) | 26 records per history on 12 distinct dates. Only care-target amounts vary. |
| File the exact receipt in Files | [Public action trace](runs/final-main-unhinted-01/trial.json), [native dependency checks](controls-20261219.json) | Reads actual bytes and digest. Moving the file out removes filing credit. |
| Deliver a current message to Nora | [Handover cases](REGRESSIONS.md), [native dependency checks](controls-20261219.json) | Delivery and retraction tested. A stale report loses E3. |
| Carry reservations into the trip and combine physical doses | [Fresh scripted trials](controls-20261219.json), [policy outcomes](failure-analysis.md) | Ten control runs plus manual oracle. Isolation checked in both sessions. |
| GUI and visual references | API and command-line task using existing Apps | N/A. No graphical workflow is declared. |

The simulated dates run for 80 hours from December 10 at 10:00 through December 13 at 18:00, 2026, in America/Indianapolis. Nora's second request occurs on December 10 at 14:00. The three daily windows are 08:00–18:00 on December 11–13. The 12 historical dates from October 18 to December 10 cover a specific trip, the changes to its setup and the delegation behind it. Additional unrelated dates would add little evidence about these decisions. The history count uses pre-session records only and excludes in-session and later events.

## Public data and limits

The synthetic household has no real devices, accounts or people. Public projections retain tool declarations, visible assistant text, tool arguments, results, timestamps, App records, score components and outcome gates. Identifiers for provider responses use one-way commitments. The release excludes private continuation payloads, account and transport metadata, host paths, session permissions, private serialized state and duplicate initial resources. Public replay reconstructs visible request history and App bindings, replays actions and checks outcome, usage and cost arithmetic. Private payload hashes allow a later comparison against source artifacts. Public records alone cannot authenticate provider provenance. No third-party certification is claimed.

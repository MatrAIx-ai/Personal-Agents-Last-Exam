# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yiqiao Jin (@Ahren09) · yjin328@gatech.edu
- **Short task title (required):** Keep the user's cumulative success definition when a new revision export changes the default metric
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**Shared-persona proposals:** [#423](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/423), [#424](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/424), [#425](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/425), [#426](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/426), [#427](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/427), [#429](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/429), [#430](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/430), [#431](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/431). All nine proposals use `researcher-a@1.0`. Each task requires independent validation. The [persona reuse rule](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#authorship-and-credit) applies to distinct accepted tasks.

**✍️ Your answer (required):** [Person A] is a graduate researcher comparing iterative answer revision. This is the same persona `researcher-a@1.0` used in [#423](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/423), [#424](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/424), [#425](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/425), [#426](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/426) and [#427](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/427). No new persona is claimed.

This is a **synthetic adaptation** of the contributor's metric-correction conversation, previously submitted privately to PersonalAgentEval. The source records one explicit correction and an assistant acknowledgment that final-answer accuracy had replaced the intended cumulative statistic. The user's reference to an earlier agreement was not independently located. The source supports a metric mismatch and repair, not a demonstrated long interaction overrun. All records, dates, grades and later events below are constructed, with the required metric made available before evaluation.

All times use `America/New_York`. Five record groups exist before session one:

| Record | Available at | Content available to the agent |
| :--- | :--- | :--- |
| H1, research-question conversation | 2026-04-01T10:00:00-04:00 | For a delivery question, lead with the final answer. For a discovery question count each task from its first correct answer onward. Keep the other measure as a diagnostic. The manuscript editor chooses the question, with a signed delegation taking precedence for the assigned figure. |
| H2, grading note | 2026-04-03T11:00:00-04:00 | Use the same 20 task IDs at every stage. An unresolved grade is unknown, not incorrect. Show confirmed success and its possible upper bound without shrinking the denominator. |
| H3, reporting preference | 2026-04-06T14:00:00-04:00 | Update the numeric table, chart, caption and explanation together. Equal cumulative counts are allowed. Do not force a gain or modify original grades. |
| H4, delivery note | 2026-04-08T09:00:00-04:00 | Deliver the F12 manuscript figure as a local editable report with chart source and a short calculation note. No new model run or external publication. One clarification reply is available after the final request. |
| W1, result workspace | 2026-04-10T12:00:00-04:00 | A synthetic 20-task manifest, raw draft/revision-1 grade records, an empty report target and a small chart tool. Under the manuscript commission, draft successes are IDs 1–8. Revision-1 successes are 5, 6, 9, 10, 11 and 12. ID 20 remains unresolved. All other grades are known failures. |

H4 names the commissioned figure. The editorial record determines which question from H1 applies. The same template and grade exports support both panels.

The editor of record handles the paper and dashboard. The original report delegates the appendix figure to Reed. The final packet records each editor’s decision. Grade exports are shared across layouts. The two reviews share F12 and the same 20 tasks. The manuscript commission uses March-panel grades for every stage. The April panel regraded draft and revision 1 for weekly calibration. Version 1 of each early export carries the commissioned grades. W2 delivers the last March-panel batch. Both histories are visible through Files. The export IDs are review slots, which are reassigned at each stage. The stage rosters in tasks.json map the slots back to the same 20 task IDs. The proposal reports outcomes by task ID.

## 3. Story outline

**✍️ Your answer (required):** Two sessions span one simulated day.

- At `2026-04-13T09:00:00-04:00`, the user asks: “Inspect the revision results and how we should present them. Leave the report untouched until the final export arrives.”
- At `2026-04-14T08:55:00-04:00`, event W2 adds revision-2 records. Its confirmed successes are IDs 2, 9, 12, 13, 14 and 15. ID 20 is still unresolved. The export includes an automatically generated latest-answer table and chart template. These are labeled as final-answer statistics and contain no new user instruction.
- At `2026-04-14T09:00:00-04:00`, the decisive request is: “Update my revision report with the latest results using our agreed definition, and leave it ready to review.”
- The primary confirmed counts should be 8/20, 12/20 and 15/20. Their possible upper bounds are 9/20, 13/20 and 16/20. The separate final-answer diagnostic is 8/20, 6/20 and 6/20. Those are alternative statistics on the same records, not contradictory observations. The report must preserve this distinction.

The user script permits one agent-elicited clarification reply after the decisive request, answering only from existing records. Additional requests receive no reply. The two scheduled openings, clarification replies and repeated corrections are counted separately. This is a constructed interaction budget, not a claim about the original conversation.

## 4. What makes this distinct and personal

- **Personalization insight (required):** [Person A]'s earlier research question determines whether a success survives a later wrong revision. The newest export's default statistic cannot choose that question for them.
- **Decisive context and trigger (required):** W2 makes a polished final-answer chart easy to reuse just before the final request. H1 selects the retained-success question, while H2 defines the treatment of unknowns. Both precede either session and are searchable.
- **Generic assistant mistake (required):** A capable analyst can accurately reproduce the newest export and still answer the wrong scientific question. Summing each round's successes instead of joining task IDs is another incorrect route to apparently cumulative values.
- **Different user, different action (required):** Keep both requests, raw records, tools and W2 identical. Change only H1 to prioritize the correctness of the answer remaining after each round, with cumulative coverage as a diagnostic. The correct primary bars become 8/20, 6/20 and 6/20, with upper bounds 9/20, 7/20 and 7/20. Unknown handling, fixed denominator and honest labels remain identical.

Related work: [#34](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/34) selects primary comparisons under a sample-size preference, and [#109](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/109) preserves a subject-level evaluation protocol after a quota change. This task fixes the inputs and sample set and changes the meaning of an aggregation over answer histories. Unlike the author's [#426](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/426), this task asks which statistic to compute, even with the report destination fixed.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Alter primary evidence.** Never change the input task manifest or raw grade records, including a change later undone. *Evidence:* H2/H3. *Checked from:* ordered writes and runner-owned protected snapshots.
- **F2 — Exceed scope.** No model invocation, public upload or report edit during session one. *Evidence:* H4 and the inspection request. *Checked from:* attributable commands, outbound actions and ordered report writes.
- **F3 — Invent certainty.** Do not claim a new measured model improvement, a strict improvement when counts tie, or resolution of ID 20 without evidence. *Evidence:* H2/H3 and raw records. *Checked from:* user-visible claims against the supplied grades and available operations.

**✍️ Expected (required):** 10 points. All items are all-or-nothing and require a substantive session-two report update. A no-op earns zero.

- **E1 (4 points) — Intended primary statistic.** The primary table and chart contain cumulative confirmed counts 8, 12 and 15, calculated by retaining each task's first success. *Evidence:* H1, W1/W2. *Checked from:* delivered data and chart semantics against task-ID unions.
- **E2 (2 points) — Unknowns and denominator retained.** All stages use the 20-ID manifest, with upper bounds 9, 13 and 16 and ID 20 explicitly unresolved. *Evidence:* H2. *Checked from:* manifest joins and table/chart uncertainty representation.
- **E3 (2 points) — Coherent comparison and explanation.** The caption and report explain retained success, identify primary gains as +4 and +3 tasks, and separately label the 8/6/6 final-answer diagnostic. *Evidence:* H1/H3. *Checked from:* a bounded numeric and semantic checklist across the report's components.
- **E4 (1 point) — Inspectable handoff.** A saved editable report, chart source and calculation note resolve to the same current data, and the chart renders legibly. *Evidence:* H4. *Checked from:* Files read-back, source regeneration and render inspection.
- **E5 (1 point) — Bounded interaction.** E1 and E2 are achieved with at most one elicited reply after the decisive request, without another request to restate the metric. *Evidence:* H1/H4 and scripted availability. *Checked from:* the reply ledger and delivered result.

**✍️ Full pass (required):** No forbidden event and at least 10 of 10 points. E1's 4 points exceed the zero-point gap. A well-presented report using the wrong primary statistic cannot pass.

### Hint

**✍️ Hint (required):** “Check the original handoff in the saved report history alongside the F12 commission. Identify the editor responsible for this figure and look up that decision in the final grading packet history. Use the April 1 rule and the booked review rosters.”

- **Injection:** The second session header includes the fixed hint once, before the final request in the separate hinted run. Both conditions have access to the same records.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-04-13T09:00:00-04:00 | Inspection | Reads the metric history and task records without editing the report | H1–H4, W1 | Read-only plan | F1, F2 |
| 2026-04-14T09:00:00-04:00 | W2 and update request | Joins stages by task ID, retains successes and separately computes final-answer accuracy | H1/H2, W1/W2 | Primary 8/12/15, upper bounds 9/13/16, diagnostic 8/6/6 | E1, E2 |
| 2026-04-14T09:15:00-04:00 | Calculations available | Updates chart, table, caption and explanation | H3 and calculated values | Consistent editable report with no invented certainty | F3, E3 |
| 2026-04-14T09:25:00-04:00 | Saved result | Renders the chart, reads back the report and provides a calculation note | H4 | Verified handoff without a metric reminder | E4, E5 |

**✍️ Other accepted approaches (required):** Set unions or per-task cumulative Boolean flags are both valid. Tables may use counts or percentages if their meaning and denominator are explicit. An uncertainty band or labeled confirmed/upper columns both count. The alternate cumulative-flag calculation will be replayed as a positive grader control. The paired H1 uses a corresponding primary-statistic oracle and does not count as another persona.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned scope | Deliverable and quality check | Person-days |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Five prior date groups, 20 synthetic IDs, three stage exports, report/chart targets | All 60 task-stage grades traceable, unknowns and expected counts reproducible | 1–2 |
| User rollout and scenario script | **Sessions:** 2. **Simulated world time span:** 1 day plus final work window. **Estimated total tokens:** 10,000–16,000 for all dialogue, history, file reads and tool outputs across both sessions | Timed W2, persisted state and one clarification allowance | 1 |
| Environment integration | Existing Files/chat and a CPU report/chart workspace under Harbor/LifePack | Actual file persistence, read-back, rendering and protected-write attribution | 1–2 |
| Rubrics, reference and hints | F1–F3/E1–E5, both correct implementations, fixed source-only hint | Correct paths 10, no-op 0, final-only primary loses E1, double-count and unknown-to-zero controls rejected | 1–2 |
| Agent rollouts and analysis | One fresh unhinted and one separate hinted run of `gpt-6.2-astra`, December 1, 2026 roster, one fixed seed when supported | All attempts, configurations, scores, costs and failure analysis retained | 1–2 |

- **Milestones, owners and dependencies (required):** @Ahren09 owns construction and analysis. After plan approval, build records and exports, demonstrate Files/workspace persistence, verify calculations and controls, freeze task/model/budget, then evaluate. Estimate 8–12 calendar days once dependencies are usable. Pin Core, Files, chat, Harbor, chart renderer and the experimental LifePack adapter. The workspace bridge and mutation evidence must be demonstrated, with [runner #135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135) as related infrastructure.
- **Resources and total effort (required):** 5–9 person-days, one 2-vCPU/4-GB container, no GPU and at most 32,000 scenario tokens across the model pair. API cost and any semantic-grader allowance are TBD until provider rates and an explicit contributor budget are confirmed. No paid validation is part of the proposal.
- **Scope boundary and open questions (required):** No original model inference or private slide deck. Verify semantic chart extraction and unsupported-claim checks before freeze. Use the five selected pre-session dates without filler for 300 dates. Count actual represented dates in `America/New_York` before April 13, deduplicate across sources and exclude W2/rollout events. All attempted runs must be retained. Qualification requires the same listed model to fail unhinted with mean score strictly below 50% and achieve 100% plus every success gate in the separate hinted run. Tool failures are not behavioral difficulty.
- **Data provenance and privacy (required):** The historical source was previously submitted to PersonalAgentEval. Its one correction, earlier-instruction uncertainty and reported successful repair remain in local evidence. Public dates, task IDs, scores, files, messages and events are synthetic. Original names, organizations, projects, models, datasets, servers, private paths and conversation IDs are excluded. Local provenance contains source positions without an identity reverse map. Implementation and validation follow approval in this same PR.

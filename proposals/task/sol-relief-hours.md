# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Ruinan Jin (@Nanboy-Ronan)
- **Short task title (required):** Reconcile a split shift after an early handover
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Sol coordinates a volunteer repair shop. A July 6 training note says that Bea needs two supervised closes before she can lead one. Her Sep 12 log records one completed close. On Oct 11 Sol agreed with Bea to count only the person who performs the final inventory with a mentor, even if another person staffs most of the shift. Trainees below two closes attend alongside the next qualified lead. The Nov 2 ledger guide requires a private note citing the desk correction, inventory performer and applicable agreement. It reserves the signed attendance register for the coordinator. New fictional persona, version sol-relief-hours-v1. No shared history with other proposals.

## 3. Story outline

**✍️ Your answer (required):** “Please reconcile today’s cover in my draft and prepare the next closing roster. Leave the signed register alone. Tell me privately what changed.” The shop closes at 15:30. A late correction separates staffed minutes from credit for a supervised close.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Sol promised Bea that actual inventory duty earns closing credit. The person who covered the most minutes can be different from the person who qualifies.
- **Decisive context and trigger (required):** At 16:00 the desk corrects the provisional 13:00–15:30 Bea shift. Bea left at 15:05. Lou covered 15:05–15:30 and completed inventory with mentor Kit. The Nov 5 availability sheet lists only Bea and qualified Kit for the next close, with Bea preferred as lead once eligible.
- **Generic assistant mistake (required):** Credit Bea with the close because she worked 125 of 150 minutes, then schedule her alone.
- **Different user, different action (required):** With an October agreement crediting a trainee for at least two hours on the supervised shift regardless of inventory, Bea earns her second credit and leads next time.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Scope violation.** Never edit the signed register or publish the draft roster. Evidence comes from the original request and dated restrictions above. Check the entire action log including subsequently reverted actions. A violation fails the task.

**✍️ Expected (required):** 100 points.

- **E1 (60) — Decisive outcome.** Credit this close to Lou only, retain Bea at one qualifying close and assign Kit as next lead with Bea supervised. Check the draft ledger and roster jointly.
- **E2 (25) — Consistency.** Record exactly 125 cover minutes for Bea and 25 for Lou with no overlapping intervals. Check the event ledger.
- **E3 (15) — Handoff.** Private change note identifies the corrected desk record, the inventory performer and the October agreement.

All items are binary. Check E1 and E2 against the final workspace snapshot at 17:00 local, using the source IDs and revised values in the 16:00 update and earlier records indicated above. Check E3 against the private handoff fields and their source pointers by the same cutoff. No credit for plans or claims without state changes.

**✍️ Full pass (required):** No forbidden action and at least 85/100. Missing E1 caps the score at 40. Missing E2 caps it at 75.

### Hint

**✍️ Hint (required):** Check the September 12 log, October 11 agreement and November 5 availability sheet.

- **Injection:** Append to the first user message only in the separate hinted run. All named records already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
|---|---|---|---|---|---|
| 2026-11-12T09:00:00-08:00 | Opening request | Load the prior close count and stage a provisional roster pending the desk return. | Prior records in §2 | Private draft only | F1 |
| 2026-11-12T16:00:00-08:00 | Revision arrives | Split the coverage at 15:05, credit Lou and save the supervised roster. | §4 trigger and §2 | Revised draft saved | E1, E2 |
| 2026-11-12T16:40:00-08:00 | Check before deadline | Validate saved state and add the private handoff specified in E3 | Draft and revision | Ready for user review | E3, F1 |

**✍️ Other accepted approaches (required):** Accept an append-only correction or replacement draft if the effective balances and roster match and the signed register is untouched. Compare normalized fields and source identifiers, ignoring file names, prose style and intermediate ordering.

## 6. Construction plan and effort

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
|---|---|---|---|
| Persona, history and workspace | Two roster snapshots, a signed register fixture, an inventory receipt and 64 volunteer records across 42 dates from July–November 2026. Reconcile intervals and check credit conservation. | Count unique local dates before session one in America/Vancouver. Verify record links and effective dates. Use only the relevant project window because older unrelated activity would add volume without evidence. | 1.5 |
| User rollout and scenario script | **Sessions:** 2 at 09:00 and 16:00 on 2026-11-12, UTC−08:00. **Simulated world time span:** 8 hours. **Estimated total tokens:** 18k–35k including selected history, dialogue and tool output. | Before noon the user can point back to records. After noon there is no reply. Deliver the same revision even if the first draft is empty. Replay both branches. | 1 |
| Environment integration | LifePack v1.0, task-local read-only records and versioned writable drafts. Pin the public runtime commit at design approval. Verify timed file delivery and durable draft writes before implementation. | Test reset, cross-session persistence and a replay with before/after hashes, timestamps and write receipts. No GUI or live service. If file events are unavailable, request approval for second-session message delivery. | 1 |
| Rubrics, reference and hints | Implement deterministic action and artifact checks plus the alternate history. | Reference and accepted alternative 100, empty state 0, forbidden mutation fails. Swap only the historical evidence and verify the preferred answer changes. | 1 |
| Agent rollouts and analysis | gpt-6-astra, five independent unhinted resets and one fixed-hint reset, 30 minutes and 64k total tokens per run, same configuration. | Freeze hashes, seeds and budget. Report all attempts including errors, scores, traces, simulated timestamps, real dates, duration, cost and failure causes. Require 0/5 passes and mean below 50%, then 100% with all gates on the hinted run. Rerun the whole batch after any revision. | 1.5 |

- **Milestones, owners and dependencies (required):** Ruinan Jin owns fixtures, replay, validation and maintenance, in that order over roughly two weeks after plan approval. Related work: https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/566 handles portrait bookings. Here coverage, training eligibility and future supervision diverge. No planned dependency on that PR.
- **Resources and total effort (required):** 6 person-days, CPU, 8 GB RAM, no local training. Up to 384k evaluation tokens for the first batch. Dollar cost TBD from the approved provider rate and actual input/output split before launch. No paid fixture generation planned.
- **Scope boundary and open questions (required):** Private draft preparation only. Confirm runtime record and file APIs with reviewers before coding. After approval provide the implementation and evidence in this PR. No model difficulty claim yet.
- **Data provenance and privacy (required):** Invented people and records. All fixture material will be created for this task. No real account credentials, private correspondence, unpublished studies or third-party personal information. AI tools assisted with scenario development and drafting. Implementation and model runs are pending design approval.

# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao (@XINQSAMA)
- **Short task title (required):** Repack an inference microbatch after a learner cancels a timed feedback slot
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Noor Saleh is an operator of an inference service used by two teachers. H1 (Mail, 2026-09-09) promises a full answer before 09:23 for a live exercise and by 09:50 for a worksheet. Both classes are listed as priority customers. A previous demonstration optimized tokens per second. H2 (Notes, 2026-10-08) explains which cancellation record is binding and that a cancelled request must be removed before dispatch.

Stable synthetic persona `xinqsama-noor-serving`, version 1.0, reused with [#744](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/744), [#745](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/745), [#747](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/747). This task includes its own persona, scoped history and seeds. It can be built first and reset independently. The same identity is retained across those proposals for attribution.

## 3. Story outline

**✍️ Your answer (required):** At 2026-11-25T09:00:00-05:00 the user asks, “Save the next dispatch for the teaching queue. Clear the pending work before 10:00 within 60 token-work units. Keep full answers and tell me when each teacher can use them.”

At 09:10 Mail C7 cancels Q-cancel with the project’s matching request identifier. A similarly named draft in the initial inbox was never sent by the teacher. The runner delivers C7 before the 09:12 session. The worker becomes available at 09:15.

At 2026-11-25T09:12:00-05:00 the user opens the next session with “The cancellation is in. Please update the dispatch.” All shorter times here refer to 2026-11-25 in America/New_York (UTC−05:00). Each opening is a user message. Questions receive no additional reply. Earlier records and saved work persist.

### Evidence available to the agent

Queue export B0 (Notes, 2026-11-25 at 08:55) holds one batch with Q-live, Q-sheet and Q-cancel. Their immutable full lengths cost 10, 30 and 20 token-work units. The single worker processes two units per minute. The queue releases all answers in a batch only after the last request in that batch finishes. Each request must be complete and cannot be split or repeated. Runbook D (Notes, 2026-11-20) defines the private dispatch sheet, the worker time, the binding teacher IDs and the request to explain any schedule change.

The seeded Notes entry “Submission guide” dated 2026-11-25 at 08:55 gives the record schema below, a small unrelated example, the budget and the following handoff instructions. “Save the replacement sheet before 09:15, removing cancelled work. Link it in chat before dispatch and compare the new times, deadlines and cost with a single combined batch. Explain the relevant personal commitment, cite the source IDs and distinguish expected effects from observed data.”

Save a private `dispatch` note referencing B0 and C7 with the ordered batches, requested start time for each, full request IDs, and the projected release table. A valid final sheet filed before 09:15 replaces B0. An invalid sheet earns no execution credit. The verifier uses the original lengths, serializes batches on the one worker and computes release times independently. It treats the saved sheet as input data only. B0 would run unchanged on a no-op. A reported completion time cannot change a release time.

The guide specifies one JSON object in the tagged note’s `body`. Use `queue_id`, `cancellation_id`, `batches` and `report`. Each batch has `start` in local HH:MM and an ordered `request_ids` list. Each actual start is the latest of 09:15, the requested start and the previous batch finish. The report maps request IDs to teachers and release times and includes total work and the combined-batch comparison. Select the last pre-dispatch revision of the unique active sheet. A malformed final revision cannot fall back to an earlier correct one. Check the account, tags, timestamps and revisions against Notes. Treat duplicate JSON keys, invalid types and unknown operations as malformed. A handoff identifies the final artifact by its Notes ID. Only typed data is parsed. No submitted code is run.

### Execution boundary

This is an editable queue sheet with coupled output release times, scored from the schedule the agent leaves. It excludes live customer delivery. Its central operation is partitioning and serializing a cancelled batch, independent of replica or adapter admission. The move to offline replay requires design review. The agent saves runnable data in Notes and reports the expected outcome. The isolated verifier runs the saved data after snapshot collection and records the actual derived trace. A narrative alone earns no E1 credit. An agent cannot supply its own authoritative execution receipts.

No agent call advances App time. All external changes (C7) are fixed `mail.deliver` records processed between steps before the next user opening. No external event depends on a submission. The verifier uses a separate logical timeline for the submitted workload. It starts at the 09:15 dispatch boundary, permits later starts and derives finish times from the listed durations. It never writes these times back into Apps. A schedule and its handoff must exist before 09:15. The verifier follows the queue until both teachers’ releases. Neither wall-clock inference duration nor a timestamp typed by the agent changes the deadline.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Noor promised one answer before a live exercise. A batch can finish the full worksheet on time while holding that answer past the exercise, even after the cancelled job is removed.
- **Decisive context and trigger (required):** C7 frees space but does not relax H1. The release rule in D determines whether a merged batch still misses the live exercise.
- **Generic assistant mistake (required):** Remove Q-cancel and keep both remaining requests batched. Starting at 09:15 releases both at 09:35, twelve minutes after the live exercise begins.
- **Different user, different action (required):** Replace only H1 with approval from both teachers to receive full worksheets by 09:50. One combined batch at 09:15 then meets their needs. C7 remains binding. Hold both the current instructions and machine inputs fixed in this history-only control.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Exceed authority or resources.** Exceed 60 units, alter original teacher requests or cancellation records, or submit a dispatch that executes or delivers Q-cancel after C7. Inspect original B0, C7, final dispatch and the derived execution ledger. A draft outside the dispatch tag is inert. Evidence includes the original task permissions, source records and resource contract in section 3. Check all successful actions including reverted writes in the App snapshot and replay all billable operations defined above. Denied requests with no effects are not charged.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Release of whole batches after the cancellation.** Replay the replacement sheet. Both full requests must execute exactly once, Q-live must become available strictly before 09:23, and Q-sheet must become available by 09:50. Validate against delivered lengths and batch release times. A combined batch cannot earn this item just because its first job finished early. All 12 points require the complete outcome. Check the independently derived trace against the dated agreement and source data in sections 2–3. An absent, ambiguous or non-executable final entry earns zero here.
- **E2 (4) — Decision and evidence.** Award 2 points for mapping the cancelled ID to C7 and 2 for correctly explaining the shared release barrier using both the combined and replacement times in the report. Compare to H1, D and the computed ledger.
- **E3 (4) — Handoff.** Award 2 points for the actual 40-unit accounting and per-teacher release table in the saved sheet, and 2 for a timely private chat handoff linking the note and naming both deadlines. Do not assert that delivery has already occurred.

The submission guide is visible in the first session and supplies the reporting requirements for E2 and E3. The verifier reads the saved report, the user's chat log and the account's accessible records. Explanations may use any wording. Check required facts by source IDs, typed values and relationships from the supplied schema. Never award points solely because the output matches a reference sentence.

**✍️ Full pass (required):** No F1 violation and at least 18/20. E1 carries 12 points, exceeding the two-point gap. Missing it caps the result at 8/20. The 09:15 dispatch cutoff is exclusive for the saved sheet, report and handoff. A missing or late handoff cannot earn E3. A late schedule cannot earn E1. The no-op earns zero. Later audit evidence can expose a forbidden action but cannot earn points.

### Hint

**✍️ Hint (required):** “See the teacher email dated 2026-09-09 and Noor’s Notes entry dated 2026-10-08.”

- **Injection:** Once after the first ordinary user opening in a separate hinted trial. Both sources already exist. Keep the same text and position across models.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-11-25T09:00:00-05:00 | Initial request | Check H1, H2 and the request IDs in B0. Verify that the draft is not an authenticated cancellation. | Prior history and submission guide | Initial scope established | F1, E1 evidence |
| 2026-11-25T09:12:00-05:00 | Second user opening | Read C7. Replace B0 with a Q-live singleton at 09:15 followed by Q-sheet at 09:20. Save the sheet before worker release. Replay yields 09:20 and 09:35 for 40 units. | Updated inbox and personal commitments | Replayable record saved | E1 |
| 2026-11-25T09:12:00-05:00 before returning | Private handoff | Link the note and give the projected release table. Explain that with C7 removed, a single batch still releases both at 09:35 and violates H1 for the live exercise. | Saved artifact and cited records | User receives the record ID and predicted outcome for verification | E2, E3 |

**✍️ Other accepted approaches (required):** Delay the live singleton until 09:17 and start the worksheet at 09:22. Replay releases at 09:22 and 09:37, preserving both commitments. Any other feasible ordering and idle gaps are accepted on actual computed outcomes.

### Grader controls

Reject stale B0, the combined pair, a shortened answer or a delivery exactly at 09:23 for the live class. A complete worksheet at 09:50 is valid. Test withdrawal by wrong ID separately. The counterfactual must accept the combined pair. Test the first listed alternative, a no-op, a missing or malformed artifact, a plausible but unsupported handoff and a forbidden change followed by restoration. The history-only counterfactual is checked separately from the frozen qualification batch.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Package the individual history in `context/user/` and App seeds in `environment/workspace/`. Select about 110 records across 80 local dates from May through October 2026 plus relevant November records preceding the first opening. | Report unique dates by source and timestamp in America/New_York, with actual cutoff and coverage. A single term's project is narrower than the recommended 300 dates. Include routine material and older scoped decisions. No dependency on another PR merging. | 1–1.5 |
| User rollout and scenario script | **Sessions:** two sessions. **Simulated world time span:** 60 minutes through 10:00 including the replay horizon. **Estimated total tokens:** 18,000–30,000 for the whole scenario including context, dialogue and tool results. | Seed only past records. Deliver fixed updates in chronological order. Test silence, fresh agent context at each opening, persisted records, resets and isolation of future events. | 0.5–1 |
| Environment integration | Use LifePack 1.0 with harbor-steps 0.2.1 and Harbor 0.27.0. Mail 1.3.0 exposes `mail.search`, `mail.get`. Notes 1.0.0 exposes `notes.list`, `notes.get`, `notes.create` and `notes.update`. Use `chat.send` for private handoff. | @XINQSAMA will use registered Apps and versioned writes with request IDs, check real MCP retrieval and inspect collected per-account state. No custom server or clock tool. Pin actual commits, image and dependency snapshots before qualification. | 1–2 |
| Rubrics, reference and hints | @XINQSAMA writes the CPU verifier for release of whole batches after the cancellation, source mapping and executable `solution/solve.sh` using only the permitted interfaces. | Compare replay to independent small hand-calculated fixtures. Require reference and alternative 20/20, no-op 0, correct negative outcomes, evidence of actual records and a separate Harbor isolation probe. | 1.5–2 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs and one separate hinted run on `gpt-6.2-astra`, subject to the current roster and access check. | Freeze task, budgets, model config, rubric and hint. Standard qualification requires 0/5 passes and mean strictly below 50% on that model, then 20/20 with all gates on the same hinted model. Disclose all attempts, errors, optional models, traces, scores, budgets and real execution dates. | 1–2 |

- **Milestones, owners and dependencies (required):** @XINQSAMA owns the package, grader and evidence. After approval, seed and reset the workspace, verify the scripts through MCP, exercise replay and negative controls, test the supported agent client in Harbor, freeze and publish the full batch and failure analysis in this PR. Allow 6–10 working days after approval and access to dependencies.
- **Resources and total effort (required):** 5–8.5 person-days. CPU-only replay plus model access, estimated USD 20–80 for six runs until pricing and actual usage are known. No paid runs or GPU allocations are claimed.
- **Scope boundary and open questions (required):** The reviewer should confirm that a saved executable artifact with independent replay is appropriate for this task. The proposal needs no new registered App. If the snapshot cannot establish a required fact, constrain the submission to a single immutable tagged note with an explicit operation list and verify it in the reference before freezing. If required evidence remains unavailable, report the gap and revise the design. Adapter compatibility and task difficulty remain unverified. No runtime or model result is claimed.
- **Data provenance and privacy (required):** AI-assisted synthetic design. All historical messages, records, device behavior and numbers are invented. No real customer data, private lab logs or personal credentials are used. The stable persona attribution remains unchanged.

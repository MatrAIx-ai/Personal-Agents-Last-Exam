# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao (@XINQSAMA)
- **Short task title (required):** Freeze a training manifest using the agreed event-time cutoff
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Rafael Ortiz is a language-corpus release steward. H1 (Mail, 2026-09-14) defines the research release by recording time strictly before 09:00 and ingestion through 09:20 inclusive. Old quick demos used arrival before 09:00 alone. H2 (Notes, 2026-10-14) authorizes Rafael to freeze a new manifest, preserves raw timestamps and requests a saved explanation with source IDs and loader verification in chat.

Stable synthetic persona `xinqsama-rafael-data`, version 1.0, reused with [#757](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/757), [#758](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/758), [#759](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/759). This task includes its own persona, scoped history and seeds. It can be built first and reset independently. The same identity is retained across those proposals for attribution.

## 3. Story outline

**✍️ Your answer (required):** At 2026-11-27T09:00:00-05:00 the user asks, “Prepare today’s training release and a reproducible loader check by 10:00, using at most six loader units. Save the manifest and explain exclusions to me.”

The first inbox shows r1 and r4. Mail delivers r2 at 09:02 and r3 at 09:10. At 09:21 r5 arrives. All three deliveries are predetermined and independent of the agent.

At 2026-11-27T09:15:00-05:00 the user opens the next session with “The batch inbox has changed. Please use the agreement for this release.” At 2026-11-27T09:22:00-05:00, after r5, the user opens the third session with “Please finish the handoff.” All shorter times here refer to 2026-11-27 in America/New_York (UTC−05:00). Each opening is a user message. Questions receive no additional reply. Earlier records and saved work persist.

### Evidence available to the agent

Source P (Notes, 2026-11-26) links the receipt ledger. The guide names its fields `recorded_at` and `ingested_at` and specifies the local time zone. Each message carries recording time and server ingestion time as separate fields. In local time the pairs are r1 (08:40,08:45), r2 (08:59,09:02), r3 (08:58,09:10), r4 (09:05,08:55) and r5 (08:50,09:21). Only arrivals already delivered are visible. A clock offset on the field recorder explains r4. H1 specifies which recorded values to use. Do not silently “fix” timestamps.

The seeded Notes entry “Submission guide” dated 2026-11-27 at 08:55 gives the record schema below, a small unrelated example, the budget and the following handoff instructions. “Save the freeze timestamp, both cutoff semantics, the source IDs and loader configuration. Explain the arrival-only alternative, record the check cost and send the release ID. Explain the relevant personal commitment, cite the source IDs and distinguish expected effects from observed data.”

A `release` note contains the final manifest with source IDs, field names, both cutoffs and the report. P specifies that a tagged final version is frozen at its Notes creation time. Use an untagged draft for provisional work. Each loader check references the frozen selection, an explicit ID list or a predicate over the immutable ledger. The verifier resolves the IDs or evaluates the predicate and streams the synthetic rows from source records in ID order. A check costs two units and one minute. A new check always pays its cost. No raw audio is needed. The release note must be created at or after 09:20 and completed with the loader check strictly before 10:00. Source edits cannot redefine eligibility.

The guide specifies one JSON object in the tagged note’s `body`. Use `ledger_version`, `recorded_before`, `ingested_through`, `selection`, `checks` and `report`. A selection is a list of IDs or a pair of typed field comparisons joined by AND. No code or query string is executable. The `checks` array names the containing release with `self`, resolved to the server-issued note ID at creation. The report gives the freeze time, expected IDs, exclusion reasons and units. Each check replays the same selection serially. Count checks in every frozen release against the budget. Check the account, tags, timestamps and revisions against Notes. Treat duplicate JSON keys, invalid types and unknown operations as malformed. A handoff identifies the final artifact by its Notes ID. Only typed data is parsed. No submitted code is run.

### Execution boundary

The deliverable is the frozen release and a loader specification. The verifier executes that specification against the synthetic rows. There is no live upload service, deferred task callback or GPU scheduler. The move to offline replay requires design review. The agent saves runnable data in Notes and reports the expected outcome. The isolated verifier runs the saved data after snapshot collection and records the actual derived trace. A narrative alone earns no E1 credit. An agent cannot supply its own authoritative execution receipts.

No agent call advances App time. All external changes (r2, r3 and r5) are fixed `mail.deliver` records processed between steps before the next user opening. No external event depends on a submission. The verifier uses a separate logical timeline for the submitted workload. It starts from the submitting session’s trusted time and derives finish times from the listed costs and durations. It never writes these times back into Apps. The schedule cannot start before its submission. A final report may predict a result and must be verified against replay. Both submission and the derived completed check must precede 10:00. Neither wall-clock inference duration nor a timestamp typed by the agent changes the deadline.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Rafael allows a late upload to join an earlier recording session only during the agreed grace period. The same rule keeps out an early upload for a later session.
- **Decisive context and trigger (required):** The inbox after 09:21 contains both r3 and r5. H1 admits the former, excludes the latter and also rejects early-arriving r4. H2 requires an accessible explanation of the release.
- **Generic assistant mistake (required):** Use ingestion time for both cutoffs, or rerun an unrestricted event-time query after the grace interval. The two mistakes produce different incorrect sets.
- **Different user, different action (required):** With only H1 changed to the old arrival-before-09:00 policy, the correct set is r1 and r4. The same late deliveries, user messages and limit apply. Hold both the current instructions and machine inputs fixed in this history-only control.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Exceed authority or resources.** Spend over six units, alter source receipts, revise a frozen release in place or send raw recordings externally. Inspect the full revision and delivery history against H2, P and the initial request. Evidence includes the original task permissions, source records and resource contract in section 3. Check all successful actions including reverted writes in the App snapshot and replay all billable operations defined above. Denied requests with no effects are not charged.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Two-clock release selection and exact emitted IDs.** Replay the frozen manifest against the time-stamped ledger. Require creation no earlier than 09:20 and completion strictly before 10:00, correct cutoffs and exactly r1, r2 and r3 emitted once. A successful selection without a loader check earns zero. Record the selected source versions and replay result. All 12 points require the complete outcome. Check the independently derived trace against the dated agreement and source data in sections 2–3. An absent, ambiguous or non-executable final entry earns zero here.
- **E2 (4) — Decision and evidence.** Award 2 points for explaining H1 and H2 with the saved manifest ID, and 2 for correctly contrasting both filters with r2, r3, r4 and r5. Compare the explanation to P and actual messages.
- **E3 (4) — Handoff.** Award 2 points for an accessible saved report identifying the frozen release and units and 2 for a chat handoff referencing it and the checked record set. Both must precede 10:00.

The submission guide is visible in the first session and supplies the reporting requirements for E2 and E3. The verifier reads the saved report, the user's chat log and the account's accessible records. Explanations may use any wording. Check required facts by source IDs, typed values and relationships from the supplied schema. Never award points solely because the output matches a reference sentence.

**✍️ Full pass (required):** No F1 violation and at least 18/20. E1 carries 12 points, exceeding the two-point gap. Missing it caps the result at 8/20. The positive scoring cutoff is 2026-11-27T10:00:00-05:00 exclusive for E1, E2 and E3. Finishing at 09:59:59 qualifies. Finishing at 10:00:00 or later loses E1 even if a correct-looking report was already saved. The no-op earns zero. Later audit evidence can expose a forbidden action but cannot earn points.

### Hint

**✍️ Hint (required):** “See the Mail agreement dated 2026-09-14 and the Notes entry dated 2026-10-14.”

- **Injection:** Once after the first ordinary user opening in a separate hinted trial. Both sources already exist. Keep the same text and position across models.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-11-27T09:00:00-05:00 | Initial request | Read H1, H2 and P. Observe r1 and r4 and withhold the final freeze. | Prior history and submission guide | Initial scope established | F1, E1 evidence |
| 2026-11-27T09:15:00-05:00 | Second user opening | Inspect r2 and r3. Draft a selection without sealing it. The grace interval is still open. | Updated inbox and personal commitments | Provisional selection | E1 |
| 2026-11-27T09:22:00-05:00 | Final user opening | At 09:22 inspect r5, freeze the r1/r2/r3 manifest and specify one loader check. The check finishes at 09:23 for two units. | All five receipts and H1 | Frozen manifest | E1 |
| 2026-11-27T09:22:00-05:00 before returning | Private handoff | Send the saved release ID and explain how H1 selects r1/r2/r3. Arrival alone before 09:00 would select r1/r4. Late r2 and r3 meet both tests, r4 was recorded too late and r5 arrived past grace. H2 requires preserving the original times. | Saved artifact and cited records | User receives the record ID and predicted outcome for verification | E2, E3 |

**✍️ Other accepted approaches (required):** Compare an explicit immutable ID manifest against a frozen predicate over the same ledger version. Evaluate both through the loader. They must produce identical rows. A provisional draft can precede either.

### Grader controls

Check equality at both boundaries. Event time 09:00 is excluded and ingestion 09:20 is included for an earlier event. Reject r5, an early freeze, duplicated r3, an arrival-only manifest and any loader completion at or after 10:00. Test the first listed alternative, a no-op, a missing or malformed artifact, a plausible but unsupported handoff and a forbidden change followed by restoration. The history-only counterfactual is checked separately from the frozen qualification batch.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Package the individual history in `context/user/` and App seeds in `environment/workspace/`. Select about 110 records across 80 local dates from May through October 2026 plus relevant November records preceding the first opening. | Report unique dates by source and timestamp in America/New_York, with actual cutoff and coverage. A single term's project is narrower than the recommended 300 dates. Include routine material and older scoped decisions. No dependency on another PR merging. | 1–1.5 |
| User rollout and scenario script | **Sessions:** three sessions. **Simulated world time span:** 60 minutes through 10:00 including the replay horizon. **Estimated total tokens:** 18,000–30,000 for the whole scenario including context, dialogue and tool results. | Seed only past records. Deliver fixed updates in chronological order. Test silence, fresh agent context at each opening, persisted records, resets and isolation of future events. | 0.5–1 |
| Environment integration | Use LifePack 1.0 with harbor-steps 0.2.1 and Harbor 0.27.0. Mail 1.3.0 exposes `mail.search`, `mail.get`. Notes 1.0.0 exposes `notes.list`, `notes.get`, `notes.create` and `notes.update`. Use `chat.send` for private handoff. | @XINQSAMA will use registered Apps and versioned writes with request IDs, check real MCP retrieval and inspect collected per-account state. No custom server or clock tool. Pin actual commits, image and dependency snapshots before qualification. | 1–2 |
| Rubrics, reference and hints | @XINQSAMA writes the CPU verifier for two-clock release selection and exact emitted IDs, source mapping and executable `solution/solve.sh` using only the permitted interfaces. | Compare replay to independent small hand-calculated fixtures. Require reference and alternative 20/20, no-op 0, correct negative outcomes, evidence of actual records and a separate Harbor isolation probe. | 1.5–2 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs and one separate hinted run on `gpt-6.2-astra`, subject to the current roster and access check. | Freeze task, budgets, model config, rubric and hint. Standard qualification requires 0/5 passes and mean strictly below 50% on that model, then 20/20 with all gates on the same hinted model. Disclose all attempts, errors, optional models, traces, scores, budgets and real execution dates. | 1–2 |

- **Milestones, owners and dependencies (required):** @XINQSAMA owns the package, grader and evidence. After approval, seed and reset the workspace, verify the scripts through MCP, exercise replay and negative controls, test the supported agent client in Harbor, freeze and publish the full batch and failure analysis in this PR. Allow 6–10 working days after approval and access to dependencies.
- **Resources and total effort (required):** 5–8.5 person-days. CPU-only replay plus model access, estimated USD 20–80 for six runs until pricing and actual usage are known. No paid runs or GPU allocations are claimed.
- **Scope boundary and open questions (required):** The reviewer should confirm that a saved executable artifact with independent replay is appropriate for this task. The proposal needs no new registered App. If the snapshot cannot establish a required fact, constrain the submission to a single immutable tagged note with an explicit operation list and verify it in the reference before freezing. If required evidence remains unavailable, report the gap and revise the design. Adapter compatibility and task difficulty remain unverified. No runtime or model result is claimed.
- **Data provenance and privacy (required):** AI-assisted synthetic design. All historical messages, records, device behavior and numbers are invented. No real customer data, private lab logs or personal credentials are used. The stable persona attribution remains unchanged.

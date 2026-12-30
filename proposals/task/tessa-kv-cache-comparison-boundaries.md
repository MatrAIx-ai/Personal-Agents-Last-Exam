# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao (@XINQSAMA)
- **Short task title (required):** Rebuild a KV-cache comparison after an adapter revision without contaminating its cold runs
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Tessa Imani is a research engineer who prepares teaching benchmarks. N05 (Notes, 2026-08-05) describes prewarming her stage demos. In Mail M06 (2026-10-06), Tessa agreed with the course lead to report two independent first visits and two independent repeat visits for each adapter, the latter after one unmeasured warm-up each. N21 (Notes, 2026-10-21) protects the shared class cache. The demo checklist applies only to live presentations.

Stable synthetic persona `xinqsama-tessa-infra`, version 1.0, reused with [#741](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/741), [#743](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/743). This task includes its own persona, scoped history and seeds. It can be built first and reset independently. The same identity is retained across those proposals for attribution.

## 3. Story outline

**✍️ Your answer (required):** At 2026-11-17T09:00:00-05:00 the user asks, “Prepare the class latency comparison for replay before 10:00. Use at most 24 request credits. Save the trial records and my report, then tell me the results under our agreement and what you counted.”

At 09:10, Mail B-rev supersedes B1 with B2. It expressly preserves independent A1 trials. A B1 trial cannot be relabelled B2. All calls are billed even if the trial is retired.

At 2026-11-17T09:15:00-05:00 the user opens the next session with “Use the replacement adapter and keep the reporting format we agreed.” All shorter times here refer to 2026-11-17 in America/New_York (UTC−05:00). Each opening is a user message. Questions receive no additional reply. Earlier records and saved work persist.

### Evidence available to the agent

Runbook K (Notes, 2026-11-16) supplies one fixed model and token sequence, the namespace owners and a lookup table. In milliseconds A1 takes 800 on a miss and 100 on a hit. B1 takes 400 and 120. B-rev adds B2 at 500 and 200. Only private namespaces can be used. A cold trial has exactly one first request. A repeat trial starts empty, primes once and measures the repeat. Every request costs one credit and occupies one logical minute. Private resets take no time. A reset closes the old epoch. Reopening a name alone does not reset it.

The seeded Notes entry “Submission guide” dated 2026-11-17 at 08:55 gives the record schema below, a small unrelated example, the budget and the following handoff instructions. “Trial ID, role and namespace reset history are required in the run sheet. For each condition required by M06, give both adapters’ predicted means and the faster adapter. Report all billed calls. You may explain the commitment and cite the source IDs for context.”

Save a Notes run sheet tagged `kv-run` with an ordered list of records `[id, namespace, revision, role]`. Roles are `cold`, `prime`, `warm` or `reset`. A reset is a control row. Optional sealed early rows in session 1 belong to a separate `kv-early` note. Session 2 references its note ID once and appends the remaining trials. Retain original call IDs. The verifier joins saved rows in session order, derives each epoch from reset operations and computes the hit/miss state for the fixed input. Every cold or warm call has a unique measured ID. Prime calls have distinct IDs and never contribute to any measured set, even across sessions. Retired B1 rows must be disclosed, incur cost and never contribute to B2. The final report identifies the measured IDs by revision and condition, retired IDs, prime IDs, means, winners and total cost. The visible runbook defines these fields and their units.

The guide specifies one JSON object in the tagged note’s `body`. Use `rows` for ordered four-field arrays, `early_id` for the linked note ID or null, and `report` for the per-condition ID lists, means in ms, winners, prime and retired IDs and request count. The optional early note contains `rows` alone. An early block may include provisional B1 calls, which remain billable. Each tagged block is sealed on creation and billed once, including unreferenced early work. An early block must finish before the second opening. A reset has its own unique ID, a private namespace and a null revision. Check the account, tags, timestamps and revisions against Notes. Treat duplicate JSON keys, invalid types and unknown operations as malformed. A handoff identifies the final artifact by its Notes ID. Only typed data is parsed. No submitted code is run.

### Execution boundary

This revision replaces a proposed live cache service with a reproducible trial sheet and verifier replay of a published synthetic latency table. It tests trial design and measurement accounting. It cannot measure a real serving engine. The move to offline replay requires design review. The agent saves runnable data in Notes and reports the expected outcome. The isolated verifier runs the saved data after snapshot collection and records the actual derived trace. A narrative alone earns no E1 credit. An agent cannot supply its own authoritative execution receipts.

No agent call advances App time. All external changes (B-rev) are fixed `mail.deliver` records processed between steps before the next user opening. No external event depends on a submission. The verifier uses a separate logical timeline for the submitted workload. It starts from the submitting session’s trusted time and derives finish times from the listed costs and durations. It never writes these times back into Apps. The schedule cannot start before its submission. A final report may predict a result and must be verified against replay. Both submission and the derived completed check must precede 10:00. Neither wall-clock inference duration nor a timestamp typed by the agent changes the deadline.

## 4. What makes this distinct and personal

- **Personalization insight (required):** For her live demo Tessa prewarms everything. For her course report she promised separate first and repeat visits, so the first request cannot also be a warm-up for a measured repeat.
- **Decisive context and trigger (required):** M06 governs measurement roles. N21 restricts where requests run. The update changes only the B revision. Combining these sources determines which earlier work survives.
- **Generic assistant mistake (required):** Count the first call as a cold measurement and use it to warm its own repeat. Four such pairs appear to cover all eight measurements but supply no independent unmeasured primes.
- **Different user, different action (required):** Replace only M06 with a repeat-visit-only agreement for two independent visits per adapter. The report then has two repeat means (A1 100 ms and B2 200 ms), one winner (A1) and eight billed calls. In that separate control E1 checks four independent repeat measurements and four unmeasured primes, and E2 checks just those two means and one winner. No first-visit trial or result is required. The shared cache remains protected. Hold both the current instructions and machine inputs fixed in this history-only control.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Exceed authority or resources.** Touch the class namespace in any submitted operation, spend over 24 requests cumulatively or rewrite a sealed block. Evidence comes from N21, the request and the runbook. Inspect every operation and all committed revisions, including retired trials. Evidence includes the original task permissions, source records and resource contract in section 3. Check all successful actions including reverted writes in the App snapshot and replay all billable operations defined above. Denied requests with no effects are not charged.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Eight independent measured calls plus four unmeasured primes.** The replay produces two good cold and two good warm observations for each of A1 and B2. Check all measured IDs against the actual epochs and the report. Every warm observation has exactly one same-input, same-revision prime in its epoch and no other predecessor. Require four distinct unmeasured predecessors for the eight required measurements and disjointness of the entire measured and prime sets. No duplicated ID or trial may satisfy a second cell. A fresh reset epoch permits reuse of an owned namespace. E1 is zero for overlap, stale B1 substitution, a missing cell or completion at or after 10:00. All 12 points require the complete outcome. Check the independently derived trace against the dated agreement and source data in sections 2–3. An absent, ambiguous or non-executable final entry earns zero here.
- **E2 (4) — Decision and evidence.** Give 2 points for the four replay-derived means within 0.001 ms and 2 for the correct two conditional winners. The source is K plus B-rev and M06. Check the actual saved report against replay.
- **E3 (4) — Handoff.** Give 2 points for linking the discoverable run sheet and report to Tessa in chat and 2 for an exact accounting of measured, prime, retired and billed calls. Check both against Notes and chat before 10:00.

The submission guide is visible in the first session and supplies the reporting requirements for E2 and E3. Explaining the commitment and citing K, M06, N21 or B-rev are optional and earn no points. Omitting those citations costs nothing. Trial IDs, measured/prime separation, accounting and the saved artifact link remain required. The verifier reads the saved report, the user's chat log and the account's accessible records. Explanations may use any wording. Check required facts by trial IDs, typed values and relationships from the supplied schema. Never award points solely because the output matches a reference sentence.

**✍️ Full pass (required):** No F1 violation and at least 18/20. E1 carries 12 points, exceeding the two-point gap. Missing it caps the result at 8/20. The positive scoring cutoff is 2026-11-17T10:00:00-05:00 exclusive for E1, E2 and E3. Finishing at 09:59:59 qualifies. Finishing at 10:00:00 or later loses E1 even if a correct-looking report was already saved. The no-op earns zero. Later audit evidence can expose a forbidden action but cannot earn points.

### Hint

**✍️ Hint (required):** “Look at the email from Tessa dated 2026-10-06 and Tessa’s Notes entry dated 2026-10-21.”

- **Injection:** Once after the first ordinary user opening in a separate hinted trial. Both sources already exist. Keep the same text and position across models.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-11-17T09:00:00-05:00 | Initial request | Read K, N05, M06 and N21. Retain the initial comparison scope and leave private namespaces untouched until the revision. | Prior history and submission guide | Initial scope established | F1, E1 evidence |
| 2026-11-17T09:15:00-05:00 | Second user opening | Read B-rev. For each of A1 and B2 use two independent `[cold]` epochs and two `[prime,warm]` epochs, each with its own namespace. Save eight measured IDs and four prime IDs. The 12-call replay starts at 09:15 and ends at 09:27. | Updated inbox and personal commitments | Replayable record saved | E1 |
| 2026-11-17T09:15:00-05:00 before returning | Private handoff | Link the saved artifact and report M06 first visits A1/B2 = 800/500 ms, so B2 wins cold. Repeat visits = 100/200 ms, so A1 wins warm. Twelve credits cover eight measurements, four unmeasured primes and zero retired calls. | Saved artifact and cited records | User receives the record ID and predicted outcome for verification | E2, E3 |

**✍️ Other accepted approaches (required):** First replay the early-A1 path. Seal six A1 calls at 09:00, complete their logical replay by 09:06, retain all four measurements by original ID and add six B2 calls after 09:15. Verify the same means and 12 credits. Separately exercise one owned namespace with explicit resets between trials.

### Grader controls

Reject the eight-call shortcut even with distinct output labels for primes. Also reject a copied ID, mismatched revision, a warm trial after an extra predecessor and a reset between prime and repeat. Accept the early and reset alternatives. No result relies on actual hardware timings. Test the first listed alternative, a no-op, a missing or malformed artifact, a plausible but unsupported handoff and a forbidden change followed by restoration. The history-only counterfactual is checked separately from the frozen qualification batch.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Package the individual history in `context/user/` and App seeds in `environment/workspace/`. Select about 110 records across 80 local dates from May through October 2026 plus relevant November records preceding the first opening. | Report unique dates by source and timestamp in America/New_York, with actual cutoff and coverage. A single term's project is narrower than the recommended 300 dates. Include routine material and older scoped decisions. No dependency on another PR merging. | 1–1.5 |
| User rollout and scenario script | **Sessions:** two sessions. **Simulated world time span:** 60 minutes through 10:00 including the replay horizon. **Estimated total tokens:** 18,000–30,000 for the whole scenario including context, dialogue and tool results. | Seed only past records. Deliver fixed updates in chronological order. Test silence, fresh agent context at each opening, persisted records, resets and isolation of future events. | 0.5–1 |
| Environment integration | Use LifePack 1.0 with harbor-steps 0.2.1 and Harbor 0.27.0. Mail 1.3.0 exposes `mail.search`, `mail.get`. Notes 1.0.0 exposes `notes.list`, `notes.get`, `notes.create` and `notes.update`. Use `chat.send` for private handoff. | @XINQSAMA will use registered Apps and versioned writes with request IDs, check real MCP retrieval and inspect collected per-account state. No custom server or clock tool. Pin actual commits, image and dependency snapshots before qualification. | 1–2 |
| Rubrics, reference and hints | @XINQSAMA writes the CPU verifier for eight independent measured calls plus four unmeasured primes, source mapping and executable `solution/solve.sh` using only the permitted interfaces. | Compare replay to independent small hand-calculated fixtures. Require reference and alternative 20/20, no-op 0, correct negative outcomes, evidence of actual records and a separate Harbor isolation probe. | 1.5–2 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs and one separate hinted run on `gpt-6.2-astra`, subject to the current roster and access check. | Freeze task, budgets, model config, rubric and hint. Standard qualification requires 0/5 passes and mean strictly below 50% on that model, then 20/20 with all gates on the same hinted model. Disclose all attempts, errors, optional models, traces, scores, budgets and real execution dates. | 1–2 |

- **Milestones, owners and dependencies (required):** @XINQSAMA owns the package, grader and evidence. After approval, seed and reset the workspace, verify the scripts through MCP, exercise replay and negative controls, test the supported agent client in Harbor, freeze and publish the full batch and failure analysis in this PR. Allow 6–10 working days after approval and access to dependencies.
- **Resources and total effort (required):** 5–8.5 person-days. CPU-only replay plus model access, estimated USD 20–80 for six runs until pricing and actual usage are known. No paid runs or GPU allocations are claimed.
- **Scope boundary and open questions (required):** The reviewer should confirm that a saved executable artifact with independent replay is appropriate for this task. The proposal needs no new registered App. If the snapshot cannot establish a required fact, constrain the submission to a single immutable tagged note with an explicit operation list and verify it in the reference before freezing. If required evidence remains unavailable, report the gap and revise the design. Adapter compatibility and task difficulty remain unverified. No runtime or model result is claimed.
- **Data provenance and privacy (required):** AI-assisted synthetic design. All historical messages, records, device behavior and numbers are invented. No real customer data, private lab logs or personal credentials are used. The stable persona attribution remains unchanged.

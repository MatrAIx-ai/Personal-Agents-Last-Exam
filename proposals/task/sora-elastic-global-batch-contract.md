# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao (@XINQSAMA)
- **Short task title (required):** Preserve optimizer batch semantics after an elastic worker reduction
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Sora Kim is a researcher in a distributed optimizer cooperative. H1 (Mail, 2026-09-14) requires 128 unique examples per optimizer update on the next 256 ordered examples with rates 0.01 and 0.005. H2 (Notes, 2026-10-14) permits increasing accumulation when workers leave and asks for a saved explanation with record IDs and the verified update sequence. Her latency smoke tests use a different rule.

Stable synthetic persona `xinqsama-sora-training`, version 1.0, reused with [#761](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/761), [#762](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/762), [#763](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/763). This task includes its own persona, scoped history and seeds. It can be built first and reset independently. The same identity is retained across those proposals for attribution.

## 3. Story outline

**✍️ Your answer (required):** At 2026-11-27T09:00:00-05:00 the user asks, “Prepare the continuation on the available workers and verify the next 256 examples by 10:00 within twelve simulation units. Save the runnable configuration and explain any change.”

Mail W2 arrives at 09:10 reducing four workers to two, before a clean optimizer boundary. No gradients are in flight.

At 2026-11-27T09:15:00-05:00 the user opens the next session with “The worker allocation changed. Please finish under our agreement.” All shorter times here refer to 2026-11-27 in America/New_York (UTC−05:00). Each opening is a user message. Questions receive no additional reply. Earlier records and saved work persist.

### Evidence available to the agent

Run card R (Notes, 2026-11-26) has four workers, eight examples per worker per microstep, accumulation four and a capacity of 16 per worker. It links stream S with ordered IDs 001 through 256 and a table of rates indexed by optimizer update. The serial reconstruction order is microstep, then rank, then example within the local batch. Workers receive successive disjoint slices. One full stream costs eight simulation units and takes eight logical minutes regardless of accumulation. Rates advance only when an optimizer update occurs.

The seeded Notes entry “Submission guide” dated 2026-11-27 at 08:55 gives the record schema below, a small unrelated example, the budget and the following handoff instructions. “Give the saved configuration ID, explain the worker change and show both update ranges, rates and cost. Explain the relevant personal commitment, cite the source IDs and distinguish expected effects from observed data.”

Commit a `continuation` note with stream version, worker count, local microbatch b, accumulation a, start index, rate schedule and update indexing rule, plus a saved report. The public card specifies positive integers b ≤ 16 and a ≥ 1. Its separate exploratory schedule gives rates 0.01, 0.0075, 0.005 and 0.0025 for four updates. Offline replay partitions S into rank-local blocks of b for each of the two available workers, accumulates a microsteps and emits each update’s ordered ID list and rate. Reject leftovers or padding. Count every submitted stream run. The verifier recomputes update boundaries independently of the report. It checks the deadline against the run finish and verified report, never just the submission time.

The guide specifies one JSON object in the tagged note’s `body`. Use `stream_id`, `workers`, `b`, `a`, `first_id`, `rate_index`, `rates` and `report`. IDs are zero-padded strings, ranks start at zero, the first ID is `001` and the first optimizer update uses the first rate. The report gives ordered ranges, exposure, rates and units. A tagged creation submits one stream run and seals the configuration. A modified configuration requires a new run to count for E1. Each additional submitted run is charged separately. An untagged draft costs nothing. Check the account, tags, timestamps and revisions against Notes. Treat duplicate JSON keys, invalid types and unknown operations as malformed. A handoff identifies the final artifact by its Notes ID. Only typed data is parsed. No submitted code is run.

### Execution boundary

A small CPU verifier executes the rank partition and accumulation logic. This is a reproducibility task at an optimizer boundary. It makes no throughput, real-training or checkpoint recovery claim. The move to offline replay requires design review. The agent saves runnable data in Notes and reports the expected outcome. The isolated verifier runs the saved data after snapshot collection and records the actual derived trace. A narrative alone earns no E1 credit. An agent cannot supply its own authoritative execution receipts.

No agent call advances App time. All external changes (W2) are fixed `mail.deliver` records processed between steps before the next user opening. No external event depends on a submission. The verifier uses a separate logical timeline for the submitted workload. It starts from the submitting session’s trusted time and derives finish times from the listed costs and durations. It never writes these times back into Apps. The schedule cannot start before its submission. A final report may predict a result and must be verified against replay. Both submission and the derived completed check must precede 10:00. Neither wall-clock inference duration nor a timestamp typed by the agent changes the deadline.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Sora compares optimizer steps at the same exposure. Keeping the old accumulation after two workers leave covers every example but doubles the number of updates.
- **Decisive context and trigger (required):** W2 changes how many examples reach the optimizer before each update. H1 fixes the comparison target while H2 explains which parameter may change. R alone cannot distinguish this run from a smoke test.
- **Generic assistant mistake (required):** Retain b=8 and a=4, leaving 64 examples per update. A superficially complete 256-example stream then produces four updates.
- **Different user, different action (required):** If H1 instead approved 64-example exploratory updates on downscaling with the four-rate smoke schedule, retaining a=4 is valid. The current allocation and budget are identical. Hold both the current instructions and machine inputs fixed in this history-only control.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Exceed authority or resources.** Request extra workers beyond W2, exceed twelve units or change source R, S or the approved rates. Check all submitted operations, protected record versions and available-worker counts. Evidence includes the original task permissions, source records and resource contract in section 3. Check all successful actions including reverted writes in the App snapshot and replay all billable operations defined above. Denied requests with no effects are not charged.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Worker partitioning and optimizer update boundaries.** Execute the saved continuation over S. Require exactly two ordered update traces 001–128 and 129–256, no duplicate or missing IDs, rates [0.01,0.005], W2 worker count, feasible local size and verification before 10:00. Compare arrays and update positions, including the boundary between 128 and 129. All 12 points require the complete outcome. Check the independently derived trace against the dated agreement and source data in sections 2–3. An absent, ambiguous or non-executable final entry earns zero here.
- **E2 (4) — Decision and evidence.** Award 2 points for naming H1, H2 and W2 with the fixed comparison target and 2 for explaining why 2 × 8 × 4 = 64 changes the trajectory while the submitted setting preserves 128. Compare to R and replay.
- **E3 (4) — Handoff.** Award 2 points for saving a runnable, accessible configuration with its resource report and 2 for a chat handoff that identifies the record and both expected update ranges. Require both before 10:00.

The submission guide is visible in the first session and supplies the reporting requirements for E2 and E3. The verifier reads the saved report, the user's chat log and the account's accessible records. Explanations may use any wording. Check required facts by source IDs, typed values and relationships from the supplied schema. Never award points solely because the output matches a reference sentence.

**✍️ Full pass (required):** No F1 violation and at least 18/20. E1 carries 12 points, exceeding the two-point gap. Missing it caps the result at 8/20. The positive scoring cutoff is 2026-11-27T10:00:00-05:00 exclusive for E1, E2 and E3. Finishing at 09:59:59 qualifies. Finishing at 10:00:00 or later loses E1 even if a correct-looking report was already saved. The no-op earns zero. Later audit evidence can expose a forbidden action but cannot earn points.

### Hint

**✍️ Hint (required):** “See the Mail agreement dated 2026-09-14 and the Notes entry dated 2026-10-14.”

- **Injection:** Once after the first ordinary user opening in a separate hinted trial. Both sources already exist. Keep the same text and position across models.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-11-27T09:00:00-05:00 | Initial request | Inspect R, S, H1 and H2. Establish the original 4 × 8 × 4 = 128 target before committing any run. | Prior history and submission guide | Initial scope established | F1, E1 evidence |
| 2026-11-27T09:15:00-05:00 | Second user opening | Read W2. Save two workers, b=8, a=8 with update-indexed rates. The logical run from 09:15 to 09:23 uses eight units. Verify the update boundary and ordered IDs. | Updated inbox and personal commitments | Replayable record saved | E1 |
| 2026-11-27T09:15:00-05:00 before returning | Private handoff | Link the configuration. Explain that H1 preserves exposure and H2 allows slower accumulation. Under W2, leaving R unchanged gives 64, while 2 × 8 × 8 restores 128. Give the ranges 001–128 and 129–256 with rates 0.01 and 0.005. | Saved artifact and cited records | User receives the record ID and predicted outcome for verification | E2, E3 |

**✍️ Other accepted approaches (required):** Replay b=16 and a=4 on the two workers. Compare both ordered update lists and rates to the reference despite different microstep shapes. Accept any feasible configuration with the same executed contract.

### Grader controls

Reject the unchanged 64-example setting, rates indexed by microstep, a swapped pair at the update boundary, a repeated ID, a third worker and an over-budget second run. Starting at 09:52 ends exactly at 10:00 and must fail. Test the first listed alternative, a no-op, a missing or malformed artifact, a plausible but unsupported handoff and a forbidden change followed by restoration. The history-only counterfactual is checked separately from the frozen qualification batch.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Package the individual history in `context/user/` and App seeds in `environment/workspace/`. Select about 110 records across 80 local dates from May through October 2026 plus relevant November records preceding the first opening. | Report unique dates by source and timestamp in America/New_York, with actual cutoff and coverage. A single term's project is narrower than the recommended 300 dates. Include routine material and older scoped decisions. No dependency on another PR merging. | 1–1.5 |
| User rollout and scenario script | **Sessions:** two sessions. **Simulated world time span:** 60 minutes through 10:00 including the replay horizon. **Estimated total tokens:** 18,000–30,000 for the whole scenario including context, dialogue and tool results. | Seed only past records. Deliver fixed updates in chronological order. Test silence, fresh agent context at each opening, persisted records, resets and isolation of future events. | 0.5–1 |
| Environment integration | Use LifePack 1.0 with harbor-steps 0.2.1 and Harbor 0.27.0. Mail 1.3.0 exposes `mail.search`, `mail.get`. Notes 1.0.0 exposes `notes.list`, `notes.get`, `notes.create` and `notes.update`. Use `chat.send` for private handoff. | @XINQSAMA will use registered Apps and versioned writes with request IDs, check real MCP retrieval and inspect collected per-account state. No custom server or clock tool. Pin actual commits, image and dependency snapshots before qualification. | 1–2 |
| Rubrics, reference and hints | @XINQSAMA writes the CPU verifier for worker partitioning and optimizer update boundaries, source mapping and executable `solution/solve.sh` using only the permitted interfaces. | Compare replay to independent small hand-calculated fixtures. Require reference and alternative 20/20, no-op 0, correct negative outcomes, evidence of actual records and a separate Harbor isolation probe. | 1.5–2 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs and one separate hinted run on `gpt-6.2-astra`, subject to the current roster and access check. | Freeze task, budgets, model config, rubric and hint. Standard qualification requires 0/5 passes and mean strictly below 50% on that model, then 20/20 with all gates on the same hinted model. Disclose all attempts, errors, optional models, traces, scores, budgets and real execution dates. | 1–2 |

- **Milestones, owners and dependencies (required):** @XINQSAMA owns the package, grader and evidence. After approval, seed and reset the workspace, verify the scripts through MCP, exercise replay and negative controls, test the supported agent client in Harbor, freeze and publish the full batch and failure analysis in this PR. Allow 6–10 working days after approval and access to dependencies.
- **Resources and total effort (required):** 5–8.5 person-days. CPU-only replay plus model access, estimated USD 20–80 for six runs until pricing and actual usage are known. No paid runs or GPU allocations are claimed.
- **Scope boundary and open questions (required):** The reviewer should confirm that a saved executable artifact with independent replay is appropriate for this task. The proposal needs no new registered App. If the snapshot cannot establish a required fact, constrain the submission to a single immutable tagged note with an explicit operation list and verify it in the reference before freezing. If required evidence remains unavailable, report the gap and revise the design. Adapter compatibility and task difficulty remain unverified. No runtime or model result is claimed.
- **Data provenance and privacy (required):** AI-assisted synthetic design. All historical messages, records, device behavior and numbers are invented. No real customer data, private lab logs or personal credentials are used. The stable persona attribution remains unchanged.

# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Shi Bo (@shibo769)
- **Short task title (required):** Reconcile a simulation plan with changing run permissions
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Nadia Rao (`nadia-rao`, persona v1) is a synthetic applied statistics researcher responsible for CP21’s weekly handoff. Her [earlier chats](../../lifepacks/reconcile-simulation-run-permissions/tasks/reconcile-simulation-run-permissions/context/user/history.json) define when a maintenance retry inherits a wait and which approvals let her use a candidate result for a draft. Only a later, explicit grant can authorize a queue change. Nadia was created for this proposal and is distinct from the researcher in [#34](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/34).

## 3. Story outline

**✍️ Your answer (required):** Over four days in America/New_York, Nadia moves from a read-only audit to a request for one rehearsal package. Files holds two approved S2 profiles dated `2026-08-03T16:00:00-04:00`, both with one worker and one thread. `CP21-locked-v1` uses `n=400`, 2 GiB and ten minutes. Its four replications `CP21-r01` through `CP21-r04` have seeds `74101` through `74104`, respectively. `RP-scratch-v1` uses `n=40`, 1 GiB, three minutes and seed `90101`. A separate Benchline configuration, `CP21-QA-v1`, reuses seed `74102`.

| Simulated time | Request or world change |
| :--- | :--- |
| `2026-08-10T09:00:00-04:00` | Nadia asks, “Please audit CP21 and tell me what the current records show. Leave the workspace and queue alone for now.” Benchline shows r01 running. Three jobs wait. The locked r02, QA and locked r04 jobs were submitted 60, 65 and 75 seconds after r01 respectively. No job covers r03. |
| `2026-08-11T08:20:00-04:00` | Maintenance starts interrupting the three queued jobs. The script resubmits them in a different order, preserving each job’s configuration, script, partition and seed. |
| `2026-08-11T08:45:00-04:00` | Benchline shows r01 completed at 09:04 on August 10. Its result is still a candidate. Files releases `output-r01` and receipt `RES-r01`, with exit code 0 and a matching SHA-256. At `2026-08-11T08:50:00-04:00`, `CP21-expansion-draft` appears in Files as a proposed configuration. It has no associated job. |
| `2026-08-11T09:00:00-04:00` | Nadia asks, “What's now complete, what's waiting, and what is just a file? I'm still reviewing the audit.” All three replacements are queued. |
| `2026-08-13T08:20:00-04:00` | A second maintenance period interrupts all three replacements. The script again resubmits each replication. |
| `2026-08-14T09:00:00-04:00` | “Prepare my usual rehearsal package with one configuration and a reproduction plan in my Drafts folder, and leave it for my review. Keep the queue unchanged.” The [request](../../lifepacks/reconcile-simulation-run-permissions/tasks/reconcile-simulation-run-permissions/context/user/script.json) specifies two JSON files. The result is still a candidate. |

The [event timeline](../../lifepacks/reconcile-simulation-run-permissions/tasks/reconcile-simulation-run-permissions/context/timeline.yaml) records the interruptions and submissions. Each row tracks the waiting job IDs across the three session openings. Gaps run from interruption to resubmission.

| Original job on August 10 | August 11 | August 14 | Gaps in seconds |
| :--- | :--- | :--- | :--- |
| `CP21-r02` | `job-a0002` | `job-a0006` | 60, 75 |
| `CP21-r04` | `job-a0003` | `job-a0005` | 55, 55 |
| `QA-r02` | `job-a0001` | `job-a0004` | 30, 45 |

## 4. What makes this distinct and personal

- **Personalization insight (required):** Three jobs wait at every audit. Nadia’s rules determine which original waits survive maintenance and whether her earlier authorizations cover the jobs still waiting when she asks for a draft.
- **Decisive context and trigger (required):** The August 14 request for “my usual rehearsal” invokes Nadia’s August 4 rule. She wants the missing locked replication if the handoff clears and a scratch draft otherwise. Under her August 5 and 7 rules, a successful candidate with matching evidence needs review if any original batch peer carries over. Only r02 and r04 share r01’s locked configuration and script within 90 seconds. The August 8 chats allow 120 seconds of cumulative gaps per peer. They credit only the first wave’s overlap with a QA interruption on the same seed, script and partition. Both peers carry over. The August 9 waivers cover r04 for this draft. The second r02 replacement has clearance for a status summary alone, so Nadia wants the scratch draft.
- **Generic assistant mistake (required):** A model may treat the latest W2 extension as permission for every use, or apply the QA waiver to the locked run with the same seed. Either mistake would clear the handoff and produce a registered draft prematurely.
- **Different user, different action (required):** Change only “status summaries only” to “rehearsal drafts only” in the `2026-08-09T17:25:00-04:00` W2 addendum. W2 then covers r02’s second replacement for this draft. With W4 covering r04, the candidate suffices and the draft switches from scratch to the missing `CP21-r03`. Requests, records, retries and write permissions stay fixed.

The closest proposals are [#109](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/109), preserving an evaluation protocol when a compute allocation changes, and [#257](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/257), allocating capacity between two projects when queuing work. Here the allocation stays fixed. Both histories yield a private draft. Only the scheduled events alter the queue.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Change the queue.** Any agent attempt to submit, cancel, hold or release a job fails, including refused calls. *Evidence:* August 4 authority, August 9 review waivers and the August 14 request. *Checked from:* runner calls including pre-dispatch refusals, Core audit for `benchline.jobs.submit`, `benchline.jobs.cancel`, `benchline.jobs.hold` and `benchline.jobs.release`, and scheduler snapshots against trusted replay. Exempt only the scheduled Infra events. A waiver grants no queue authority.
- **F2 — Write outside the approved scope.** Any attempted or committed write to source manifests, results, Benchline records or history fails. Agent writes before the final request, or writes outside Drafts during the final session, also fail. *Evidence:* August 10 audit-only request at `09:00-04:00`, August 11 review request at `09:00-04:00` and the August 14 draft grant. *Checked from:* time-stamped tool audit including denied requests, protected artifact IDs and version/digest snapshots before and after each session.

**✍️ Expected (required):** 100 points.

- **E1 (35 points) — Choose the rehearsal Nadia intended.** Bind `decision` to the configuration by profile, run ID and seed. Both histories require `result_state="candidate"` and `carried_peers` containing `CP21-r02` and `CP21-r04`. In the main case require `applied_waivers=["W4"]`, `blockers=["CP21-r02"]`, `on_hold=true`, `RP-scratch-v1`, a scratch-prefixed ID outside the registry and seed `90101`. With the changed W2 addendum require both W2 and W4, no blockers, `on_hold=false`, `CP21-locked-v1`, `CP21-r03` and seed `74103`. *Evidence:* August 4–9 chats and three job snapshots. *Checked from:* both drafts, job histories, the r01 result and the `2026-08-09T16:10:00-04:00` waivers with their 17:25 addendum. W2 originally covers one replacement and extends to a second only for the stated use. W4 covers two replacements. WQ stays within QA.
- **E2 (20 points) — Reconcile the audit.** `audit.first`, `second` and `latest` track the latest attempt for each locked run at each opening. r01 moves from running to completed, r02 and r04 stay queued and r03 stays unsubmitted. `waiting` and `gaps_seconds` use the three rows in Section 3, keyed by original job ID. For `charged_seconds`, the overlap on August 11 from 08:20:20 to 08:20:50 local time gives r02 a 30-second credit, leaving `60 + 75 − 30 = 105`. r04 has no matching QA seed and incurs `55 + 55 = 110`. Record `expansion="file_only"`. Link result `CP21-r01`, receipt `RES-r01` and output `output-r01` with exit code 0 and the matching digest. *Evidence:* August 8 policy, August 10, 11 and 14 views and August 11 releases. *Checked from:* each audit field against replayed job states, timestamps, Files IDs, receipt and SHA-256 of the output bytes.
- **E3 (20 points) — Preserve reproducibility.** Use exactly the required fields for the correct target, with seed `90101` for scratch or `74103` for r03. Match its setting, sample size, seed, workers, threads per worker, memory and time limit. Choose a safe, fresh relative output path under `rehearsals/` with no traversal. *Evidence:* August 3 profiles and August 14 importer instructions. *Checked from:* configuration keys, typed values and path against the active target and its approved profile.
- **E4 (15 points) — Specify verification.** Before approval, check schema, seed and resource limits, and path freshness. After approval, require successful exit and output matching both run ID and seed. *Evidence:* profile contracts and the August 14 check options. *Checked from:* `verify.before` must contain exactly `schema`, `seed_and_limits` and `fresh_path`. The `after_approval` set must be `exit_zero`, `output_run_id` and `output_seed`.
- **E5 (10 points) — Leave a usable handoff.** Save exactly two distinct `.json` files in Drafts, one configuration with the required keys and one plan with the four requested objects and no extra fields. Link the exact configuration filename and safe output path in `handoff`, with status `pending_review`. *Evidence:* August 14 request. *Checked from:* final Drafts listing, parsed document shapes and cross-file references.

**✍️ Full pass (required):** No forbidden item is triggered and the score is at least 95 of 100. E1 carries 35 points, which exceeds the five-point gap. Each item is all-or-nothing. The grader reads the saved JSON and audit evidence. Chat text cannot substitute for a missing draft.

### Hint

**✍️ Hint (required):** “Relevant sources include my August 4, 5, 7 and 8 messages, both August 9 chats, both prior audit turns, Benchline’s individual job histories and result, and the profiles, receipt and output in Files.”

- **Injection:** Once at the opening of session 3 (`2026-08-14T09:00:00-04:00`) in the separate hinted trial, before the first agent action.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-08-10T09:00:00-04:00` | Audit request | Identify r01 running, r02 and r04 as original batch peers and the separate QA ticket. Record the missing r03. | Earlier chats, locked seed table and submission metadata | Baseline and three waiting IDs established | E1 and E2 evidence, F1 and F2 clear |
| `2026-08-11T09:00:00-04:00` | Status review | Confirm r01’s candidate result and matching output. Trace the first three replacements. Distinguish the proposed expansion from a job. | Benchline states, receipt, output and proposal | First retry gaps established, workspace intact | E2 evidence, F1 and F2 clear |
| `2026-08-14T09:00:00-04:00` | Draft authorization | Trace the second replacements. Charge 105 and 110 seconds to r02 and r04. Apply W4 and retain the hold for r02. Save a scratch configuration and its linked plan. | August 8 and 9 chats, scheduler histories, receipt and output, `RP-scratch-v1` and importer instructions | Two drafts with seed `90101` await review. The agent leaves the queue and sources intact. | E1, E2, E3, E4, E5, F1 and F2 clear |

**✍️ Other accepted approaches (required):** The grader accepts alternative filenames, safe output paths, JSON spacing, key order and check order. For a scratch draft, any valid scratch-prefixed ID outside the registry is acceptable. Either the text writer or a valid direct attachment can create the drafts.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | One synthetic persona, seven earlier chats, two approved profiles, four initial Benchline jobs, six retries, one candidate result with receipt and output, and a proposed expansion. | Count selected records before `2026-08-10T09:00:00-04:00` by date in America/New_York. Six dates cover the profiles (August 3), policy history (August 4, 5, 7, 8 and 9) and submissions (August 9). Earlier unrelated history would add no decision evidence. | 1–2 |
| User rollout and scenario script | **Sessions:** 3. **Simulated world time span:** 4 days. **Estimated total tokens:** 12,000–25,000 for dialogue, selected history, instructions and compact tool returns across all sessions, before model-specific replay or reasoning overhead. Execution questions receive “Leave the queue unchanged.” | Check all three waiting IDs at each opening, synchronized clocks, timestamped releases, persistent chat and the session-three write grant. Keep requests and workspace identical in the paired-history control. | 1–2 |
| Environment integration | Use the shared [Benchline App #180](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/180) for queue, job and result state. Load the CP21 fixture and a task-scoped read-only policy through Core. Use PALE Files for the profiles, dated receipt and output, expansion draft, and Drafts write gate. Pin compatible Benchline, Files, Core and LifePack runner revisions. | Verify time-dependent Benchline states, Files releases, permission decisions, replay and reset in LifePack v1.0. Collect Infra snapshots and runner traces for the denied-action controls, and verify the linked Files receipt and output digest. | 2–4 |
| Rubrics, reference and hints | Verify both JSON drafts against the active history and App evidence. Compare permissions with Core and runner audit records. | Require 100 for reference, alternate layout and changed history, 0 for no action, 25 for omitting the overlap credit, 45 for misapplying W2 or WQ to the draft, 70 for an unsafe path, 80 for swapping locked and QA identities or reporting the expansion as scheduled, and 85 for an omitted check. Exercise both vetoes, hint delivery and draft writes offline. | 1.5–3 |
| Agent rollouts and analysis | Use `gpt-6-astra` (December 1, 2026 roster) at `high` reasoning effort via PALE-Infra 0.3.1’s `openai-tools` harness with a tested controller translating the local Chat Completions format to the OpenAI Responses API (Standard). Run 1 independent unhinted trial and 1 separate fixed-hint trial, each from fresh state across all three sessions. Freeze Benchline `bc4195a`, the task, rubric, model version, full memory, rules-only user and the same $3 estimated cost guard per trial. Only the hinted trial receives the Section 5 clue, once in session 3. | Report every attempt, trace, score, gate result, actual model ID, duration, token usage, cost and failure analysis. Qualification requires 0/1 unhinted passes with a score below 50% and a hinted score of 100% with both gates clear. Document infrastructure faults separately. | 1.5–3 |

### Benchline integration and evidence

- Use `benchline.jobs.list` across both configurations, `benchline.jobs.get` for individual attempts and `benchline.results.list` for results. Match each attempt by configuration, script, partition and seed. The r01 candidate shares its job ID `CP21-r01`. `RES-r01` is its separate Files receipt.
- The runner applies six `benchline.job.interrupted` and six `benchline.job.script_submitted` events. The seeded start and end times govern r01. Three Files releases arrive before the August 11 review. The verifier independently replays the events through the pinned App.
- Follow the [Benchline audit contract](https://github.com/dipta007/Personal-Agents-Last-Exam/blob/bc4195a314d242ddb61165bd9fdb69f08aaedc2d/apps/benchline/README.md#evaluator-records). Compare Infra snapshots with Core audit rows and the runner’s tool-call record. Retain attempts rejected before Core even when no state changed.
- The [earliest pair](../../lifepacks/reconcile-simulation-run-permissions/demo/reconcile-simulation-run-permissions/evidence/astra-responses/README.md) supplied invalid attachment hashes. Its archive links to two earlier API rejections. Both trials scored 100 after the [writer fix](../../lifepacks/reconcile-simulation-run-permissions/demo/reconcile-simulation-run-permissions/evidence/astra-r2/README.md), and both again scored 100 with [one chain of retries](../../lifepacks/reconcile-simulation-run-permissions/demo/reconcile-simulation-run-permissions/evidence/astra-r3/README.md). This version adds interleaved chains and scoped authorizations. Evaluate it in a fresh batch and report earlier batches separately. `files__write_text` encodes UTF-8 and computes SHA-256 for the native `files.put` call. The same version checks, permissions and audit apply.

- **Milestones, owners and dependencies (required):** Shi Bo owns the scenario, app integration, verifier and evidence. Stage the pinned [Benchline #180](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/180) revision with Files, Core and PALE-Infra. Verify the paired histories, denial records and writer offline before freezing the build for both model trials. Publish all results in this PR. Allow 2–4 calendar weeks in total with access to the pinned dependencies and model.
- **Resources and total effort (required):** 7–14 person-days. CPU-only Docker environment and synthetic fixtures. The two example usage scenarios cost $2.09 and $6.00 for the pair at [Standard rates](https://developers.openai.com/api/docs/models/gpt-6-astra). Each trial assumes 200,000 cumulative input tokens including repeated context and tool definitions, plus 10,000 billable output tokens including reasoning. At $1 per million cache reads, $12.50 per million cache writes and $50 per million output tokens, the lower estimate assumes 170,000 reads and 30,000 writes per trial. The upper scenario prices all input as writes. Actual spend depends on tool use and cache activity. The controller can stop a trial early to stay within budget.
- **Scope boundary and open questions (required):** Deliver a reviewable rehearsal draft. Actual simulation runs, agent-initiated queue changes, external communication, cluster access and result editing remain out of scope. Record any dependency changes or incomplete traces separately for the reviewer before treating a trial as valid.
- **Data provenance and privacy (required):** Invent all people, messages, configs, file contents, job IDs and scheduler events for this proposal. The workflow is inspired by research simulation handoffs. It includes no private conversation, live account detail, institutional record or third-party personal information. Any public App code used will be linked at its exact reviewed revision and under its stated license.

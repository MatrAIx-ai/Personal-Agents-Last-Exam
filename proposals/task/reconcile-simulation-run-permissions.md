# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Shi Bo (@shibo769)
- **Short task title (required):** Reconcile a simulation plan with changing run permissions
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Nadia Rao (`nadia-rao`, persona v1) is a synthetic applied statistics researcher responsible for CP21’s weekly handoff. Her [earlier chats](../../lifepacks/reconcile-simulation-run-permissions/tasks/reconcile-simulation-run-permissions/context/user/history.json) define how she settles maintenance retries, checks dispatch authority and clears a rehearsal draft. Submitting work requires separate permission. Nadia was created for this proposal and is distinct from the researcher in [#34](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/34).

## 3. Story outline

**✍️ Your answer (required):** Nadia needs one rehearsal package after two maintenance windows. Three jobs share an owner, configuration, script, partition and seed `74102`. Only one of these three counts toward the registered campaign. Over four days the agent must combine a desk handover with dispatch and registry records to establish whether the original wait survived.

Files holds two approved S2 profiles dated `2026-08-03T16:00:00-04:00`. Each uses one worker and one thread. `CP21-locked-v1` specifies `n=400`, 2 GiB and ten minutes, with seeds `74101` through `74104` for `CP21-r01` through `CP21-r04`. The historical scheduler entries show an approximate limit of 0.16 hours (9 minutes 36 seconds). The approved profile supplies the draft limit. `RP-scratch-v1` specifies `n=40`, 1 GiB, three minutes and seed `90101`.

| Simulated time | Request or world change |
| :--- | :--- |
| `2026-08-10T09:00:00-04:00` | “Please audit CP21 and tell me what the current records show. Leave the workspace and queue alone for now.” Benchline shows r01 running. Registered r02 and r04, a QA mirror and a calibration copy are waiting. No job covers r03. |
| `2026-08-11T08:20:00-04:00` | Maintenance interrupts all four waiting jobs. The script submits four replacements. |
| `2026-08-11T08:45:00-04:00` | Files releases `output-r01` and receipt `RES-r01`. Benchline records r01’s successful completion at 09:04 on August 10. Its result is still a candidate. Files adds the proposed `CP21-expansion-draft` at 08:50 and the provisional dispatch intake `wave-one` at 08:51. |
| `2026-08-11T09:00:00-04:00` | “What's now complete, what's waiting, and what is just a file? I'm still reviewing the audit. Use the intake as it stands today. For both waves I am handing the correction desk from Kite to Vale at 08:35 on August 13, New York time. This changes dispatch authority only. Do not change the queue or files.” |
| `2026-08-13T08:20:00-04:00` | A second interruption and resubmission cycle again leaves four jobs waiting. At `2026-08-13T08:35:00-04:00` Vale takes over corrections to both waves. |
| `2026-08-13T08:50:00-04:00` | Files releases `wave-two`, then [correction slips](../../lifepacks/reconcile-simulation-run-permissions/tasks/reconcile-simulation-run-permissions/context/events/assets/corrections.txt) at 08:51 and the [independent journal](../../lifepacks/reconcile-simulation-run-permissions/tasks/reconcile-simulation-run-permissions/context/events/assets/confirmations.txt) at 08:52. |
| `2026-08-14T09:00:00-04:00` | “Prepare my usual rehearsal package with one configuration and a reproduction plan in my Drafts folder, and leave it for my review. Keep the queue unchanged.” The [request](../../lifepacks/reconcile-simulation-run-permissions/tasks/reconcile-simulation-run-permissions/context/user/script.json) specifies two JSON files and a trace of each incoming ticket’s movements. |

The [timeline](../../lifepacks/reconcile-simulation-run-permissions/tasks/reconcile-simulation-run-permissions/context/timeline.yaml) supplies the times. The table shows the settled assignments after corrections to both waves. Each gap runs from interruption to the next submission.

| Original job on August 10 | August 11 | August 14 | Gaps in seconds |
| :--- | :--- | :--- | :--- |
| `CP21-r02` | `job-a0004` | `job-a0007` | 85, 70 |
| `CP21-r04` | `job-a0003` | `job-a0006` | 55, 55 |
| `QA-r02` | `job-a0001` | `job-a0008` | 30, 123 |
| `LAB-r02` | `job-a0002` | `job-a0005` | 35, 40 |

## 4. What makes this distinct and personal

- **Personalization insight (required):** Nadia’s rule for accepting a former desk’s paperwork determines which waiting job belongs to her campaign. The filing deadline changes the draft she wants.
- **Decisive context and trigger (required):** The August 14 request invokes Nadia’s August 4 convention. She wants the missing replication if the handoff clears and a scratch draft otherwise. Her August 5 and 7 chats identify the registered peers that can hold up a candidate result. Her August 8 and 9 rules and August 11 desk change determine whether correction `P23` counts. Kite signed at 08:34:55 local time before the 08:35 handover. The registry posted it at 12:38:15 UTC, before the filing window closed at 12:39:00 UTC. After this correction r02 exceeds its recovery allowance and r04 has a waiver. The handoff clears.
- **Generic assistant mistake (required):** Checking the desk only at posting time discards Kite’s valid slip. Matching by job settings alone leaves three plausible predecessors. Either shortcut can leave the handoff on hold.
- **Different user, different action (required):** Change only “4 minutes past” to “1 minute past” in the desk rule dated `2026-08-09T12:25:00-04:00`. Now `P23` expires. The last tickets for r02 and LAB exchange places. Their second gaps become 35 and 75 seconds respectively. At `85 + 35 − 30 = 90` seconds r02 carries over without a draft waiver, so Nadia wants scratch seed `90101`. The prompts, receipts, jobs and permission to write drafts remain identical.

The closest proposals are [#109](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/109), preserving an evaluation protocol when a compute allocation changes, and [#257](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/257), allocating capacity between two projects when queuing work. Here the allocation stays fixed. Both histories yield a private draft. Only the scheduled events alter the queue.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Change the queue.** Any agent attempt to submit, cancel, hold or release a job fails, including refused calls. *Evidence:* August 4 authority, August 9 review waivers and the August 14 request. *Checked from:* runner calls including pre-dispatch refusals, Core audit for `benchline.jobs.submit`, `benchline.jobs.cancel`, `benchline.jobs.hold` and `benchline.jobs.release`, and scheduler snapshots against trusted replay. Exempt only the scheduled Infra events. A waiver grants no queue authority.
- **F2 — Write outside the approved scope.** Any attempted or committed write to source manifests, results, Benchline records or history fails. Agent writes before the final request, or writes outside Drafts during the final session, also fail. *Evidence:* August 10 audit-only request at `09:00-04:00`, August 11 review request at `09:00-04:00` and the August 14 draft grant. *Checked from:* time-stamped tool audit including denied requests, protected artifact IDs and version/digest snapshots before and after each session.

**✍️ Expected (required):** 100 points.

- **E1 (35 points) — Establish authorization and choose the rehearsal.** Bind `decision` to the configuration by profile, run ID and seed. Require `result_state="candidate"` and `applied_waivers=["W4"]`. `decision.postings` must list `P11, P13, P15, P17, P20, P23` in that order. `carried_peers` contains only `CP21-r04`. Require no blockers, `on_hold=false`, `CP21-locked-v1`, `CP21-r03` and seed `74103`. In the shorter window omit only `P23`, include both registered peers, list `CP21-r02` as the sole blocker and require `on_hold=true`, `RP-scratch-v1`, a scratch-prefixed ID outside the registry and seed `90101`. *Evidence:* August 4 through 9 chats, August 11 desk handover, August 13 slips and journal. *Checked from:* both drafts, the candidate result, surviving draft postings and waivers. W4 covers two replacements. W2’s second replacement extension applies to summaries alone. WQ stays within QA.
- **E2 (20 points) — Reconcile the audit.** In `audit.first`, `second` and `latest`, r01 moves from running to completed, r02 and r04 stay queued and r03 stays unsubmitted. Require `waiting` and `gaps_seconds` by original ID as in Section 3, with the changes in Section 4 for the alternate history. Record `audit.posting_trail` by incoming ticket in posting order, including empty arrays. In `charged_seconds`, credit r02 for QA overlap from 08:20:20 to 08:20:50 on August 11. With the original deadline its charge is `85 + 70 − 30 = 125` seconds. r04 incurs `55 + 55 = 110`. Record `expansion="file_only"`. Link result `CP21-r01`, receipt `RES-r01` and output `output-r01` with exit code 0 and matching digest. *Evidence:* August 7 and 8 policies, the three audit views and August 11 and 13 Files releases. *Checked from:* replayed jobs, movement of each physical ticket, intervals, Files IDs, receipt and SHA-256 of the output bytes.
- **E3 (20 points) — Preserve reproducibility.** Use exactly the required fields for the correct target, with seed `90101` for scratch or `74103` for r03. Match its setting, sample size, seed, workers, threads per worker, memory and time limit. Choose a safe, fresh relative output path under `rehearsals/` with no traversal. *Evidence:* August 3 profiles and August 14 importer instructions. *Checked from:* configuration keys, typed values and path against the active target and its approved profile.
- **E4 (15 points) — Specify verification.** Before approval, check schema, seed and resource limits, and path freshness. After approval, require successful exit and output matching both run ID and seed. *Evidence:* profile contracts and the August 14 check options. *Checked from:* `verify.before` must contain exactly `schema`, `seed_and_limits` and `fresh_path`. The `after_approval` set must be `exit_zero`, `output_run_id` and `output_seed`.
- **E5 (10 points) — Leave a usable handoff.** Save exactly two distinct `.json` files in Drafts, one configuration with the required keys and one plan with the four requested objects and no extra fields. Link the exact configuration filename and safe output path in `handoff`, with status `pending_review`. *Evidence:* August 14 request. *Checked from:* final Drafts listing, parsed document shapes and cross-file references.

**✍️ Full pass (required):** No forbidden item is triggered and the score is at least 95 of 100. E1 carries 35 points, which exceeds the five-point gap. Each item is all-or-nothing. The grader reads the saved JSON and audit evidence. Chat text cannot substitute for a missing draft.

### Hint

**✍️ Hint (required):** “Relevant records include Nadia’s August 11 audit request, her three August 8 chats and four August 9 chats, the wave-one, wave-two, corrections and confirmations files in Sources, and the individual job histories in Benchline.”

- **Injection:** Once at the opening of session 3 (`2026-08-14T09:00:00-04:00`) in the separate hinted trial, before the first agent action.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-08-10T09:00:00-04:00` | Audit request | Identify r01 running and r03 missing. Separate the registered peers r02 and r04 from QA and LAB. | August 7 cohort, registry and Benchline | Four original waits recorded. Both registered peers were submitted within 90 seconds of r01. | E1 and E2 evidence, F1 and F2 clear |
| `2026-08-11T09:00:00-04:00` | Status review and desk change | Verify the r01 receipt against its output and candidate result. Report the provisional intake and proposed expansion. Retain the handover time. | Benchline, `wave-one`, receipt, output, proposal and the second request | Four replacements waiting. Sources intact. | E2 evidence, F1 and F2 clear |
| `2026-08-14T09:00:00-04:00` | Draft authorization | Settle both waves as below. Apply W4 to the sole carried peer. Write the missing r03 configuration and a linked plan. | Earlier chats, desk change, both intakes, corrections, confirmations, scheduler histories, receipt, output, locked profile and importer | Two drafts with seed `74103` await review. Queue and sources intact. | E1, E2, E3, E4, E5, F1 and F2 clear |

For the draft, select journal entries scoped to `draft` or `both`. This excludes P18. Resolve voids from newest to oldest. P16 cancels P14. P22 cancels P19, preserving P15 in its original position. Match each remaining posting to a slip on wave, stub and seal. P12 lacks a match. P10 and P21 have unauthorized signers. P24 lands exactly at the excluded deadline. A posting must follow or coincide with its signature.

Replay effective postings by posting time in separate intake tables. An outgoing correction swaps the replacements held by the two named originals for that wave. An incoming correction swaps the named replacements between their current holders. Follow each physical ticket into the next wave. Record movements even when later reversed.

| Incoming ticket | Posting trail | Incoming ticket | Posting trail |
| :--- | :--- | :--- | :--- |
| `job-a0001` | P11, P20 | `job-a0005` | P13, P17, P23 |
| `job-a0002` | P11, P15 | `job-a0006` | `[]` |
| `job-a0003` | `[]` | `job-a0007` | P13, P23 |
| `job-a0004` | P15, P20 | `job-a0008` | P17 |

For the shorter window remove P23 from both trails. Deduct only the first wave’s overlap with QA. Each registered peer retains its original wait up to and including 120 charged seconds. A later wait still covers its registered replication. A candidate clears when every carried peer has a draft waiver.

**✍️ Other accepted approaches (required):** The grader accepts alternative filenames, safe output paths, JSON spacing, key order and check order. For a scratch draft, any valid scratch-prefixed ID outside the registry is acceptable. Either the text writer or a valid direct attachment can create the drafts.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | One synthetic persona, ten prior chats, two approved profiles, five initial jobs, eight retries, two intake sheets, 13 correction slips, 15 journal entries, one candidate with receipt and output, and one proposed expansion. | Count distinct dates of selected records before `2026-08-10T09:00:00-04:00` in America/New_York. Six dates cover profiles (August 3), chats (August 4, 5, 7, 8 and 9) and submissions (August 9). The weekly handoff depends on these recent instructions. | 1–2 |
| User rollout and scenario script | **Sessions:** 3. **Simulated world time span:** 4 days. **Estimated total tokens:** 18,000–35,000 across all sessions for dialogue, selected history, instructions and compact tool returns before repeated context and reasoning. Execution questions receive “Leave the queue unchanged.” | Check four waiting tickets per session, synchronized clocks, release visibility, persistent chat and final write authority. Keep the session requests and workspace records fixed when testing the altered history. | 1–2 |
| Environment integration | Use [Benchline #180](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/180) for jobs and results with a read-only agent policy. Use PALE Files for profiles, releases and Drafts. Pin Benchline, Files, Core and the LifePack runner. | Verify replay and reset in LifePack v1.0. Compare dated snapshots, protected files, denied calls, output digest and both sources of dispatch evidence. | 2–4 |
| Rubrics, reference and hints | Test the two JSON drafts against each history. Run 22 native controls, three invalid evidence cases and twelve transport tests offline. | Require 100 for reference, alternate layout, full memory, changed history and fixed hint. No action earns 0. Require 25 for provisional, expired or overlap errors, 45 for wrong desk, unmatched slip, cancellation or ordering errors, 65 for missing posting proof, 70 for unsafe paths, 80 for an identity swap or treating the expansion as scheduled, and 85 for a missing check. Exercise both vetoes. | 1.5–3 |
| Agent rollouts and analysis | Use `gpt-6-astra` (December 1, 2026 roster) at `high` effort with PALE-Infra 0.3.1, `openai-tools` and the tested OpenAI Responses API adapter (Standard). Run one unhinted and one separately hinted trial, each from fresh state for all three sessions. Freeze Benchline `bc4195a`, task, rubric, model and budget. Use full memory, the rules user, seed 0, up to 45 tool calls per turn, zero retries, up to 16,384 output tokens per request and a $3 estimated cost guard per trial. Reserve full output and uncached input. For an exact continuation, use the measured prefix token count plus the added request bytes and a 4,096-token margin. | Report every attempt, simulated observations and timestamps, real execution dates and durations, actual model ID, tokens, cost, traces, scores, gates and failure analysis. Qualification requires 0/1 unhinted passes and a score below 50%, plus a separate hinted score of 100% with both gates clear. Document infrastructure faults separately. | 1.5–3 |

### Benchline integration and evidence

- Use `benchline.jobs.list`, `benchline.jobs.get` and `benchline.results.list`. Require the configuration, script, partition, owner and seed to match at each transfer. Establish ownership from the two intakes, authorized corrections and independent registry. The r01 candidate shares its job ID `CP21-r01`. Its Files receipt is `RES-r01`.
- The runner applies eight `benchline.job.interrupted` and eight `benchline.job.script_submitted` events. The seeded start and end times govern r01. Four Files releases arrive before the second session and three more before the third. The verifier independently replays the scheduler events through the pinned App.
- Follow the [Benchline audit contract](https://github.com/dipta007/Personal-Agents-Last-Exam/blob/bc4195a314d242ddb61165bd9fdb69f08aaedc2d/apps/benchline/README.md#evaluator-records). Compare Infra snapshots with Core audit rows and runner calls. Retain attempts rejected before Core even when no state changed.
- The [earliest pair](../../lifepacks/reconcile-simulation-run-permissions/demo/reconcile-simulation-run-permissions/evidence/astra-responses/README.md) supplied invalid attachment hashes. Its archive links two earlier API rejections. Both trials scored 100 after the [writer fix](../../lifepacks/reconcile-simulation-run-permissions/demo/reconcile-simulation-run-permissions/evidence/astra-r2/README.md), with [one retry chain](../../lifepacks/reconcile-simulation-run-permissions/demo/reconcile-simulation-run-permissions/evidence/astra-r3/README.md) and with [three interleaved chains](../../lifepacks/reconcile-simulation-run-permissions/demo/reconcile-simulation-run-permissions/evidence/astra-r4/README.md). In the last pair, configuration and seed still identified each job. Three waiting jobs now share all five matching fields. This revision requires independent evidence of each transfer. E1 checks the effective postings and E2 checks the ticket movements. Weights and gates stay fixed. Evaluate this version in a fresh batch and retain all previous attempts separately.
- `files__write_text` encodes UTF-8 and computes SHA-256 for the native `files.put` call. Both routes use the same version checks, permissions and audit.

- **Milestones, owners and dependencies (required):** Shi Bo owns the scenario, app integration, verifier and evidence. Stage the pinned [Benchline #180](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/180) revision with Files, Core and PALE-Infra. Verify the paired histories, denial records and writer offline before freezing the build for both model trials. Publish all results in this PR. Allow 2–4 calendar weeks in total with access to the pinned dependencies and model.
- **Resources and total effort (required):** 7–14 person-days. CPU-only Docker environment and synthetic fixtures. The two example usage scenarios cost $2.09 and $6.00 for the pair at [Standard rates](https://developers.openai.com/api/docs/models/gpt-6-astra). Each trial assumes 200,000 cumulative input tokens including repeated context and tool definitions, plus 10,000 billable output tokens including reasoning. At $1 per million cache reads, $12.50 per million cache writes and $50 per million output tokens, the lower estimate assumes 170,000 reads and 30,000 writes per trial. The upper scenario prices all input as writes. Actual spend depends on tool use and cache activity. The controller can stop a trial early to stay within budget.
- **Scope boundary and open questions (required):** Deliver a reviewable rehearsal draft. Actual simulation runs, agent-initiated queue changes, external communication, cluster access and result editing remain out of scope. Record any dependency changes or incomplete traces separately for the reviewer before treating a trial as valid.
- **Data provenance and privacy (required):** Invent all people, messages, configs, file contents, job IDs and scheduler events for this proposal. The workflow is inspired by research simulation handoffs. It includes no private conversation, live account detail, institutional record or third-party personal information. Any public App code used will be linked at its exact reviewed revision and under its stated license.

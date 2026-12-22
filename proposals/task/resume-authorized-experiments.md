# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yiqiao Jin (@Ahren09) · yjin328@gatech.edu
- **Short task title (required):** Resume authorized experiments after a backup blocker without repeated reminders
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**Shared-persona proposals:** [#423](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/423), [#425](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/425), [#426](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/426), [#427](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/427), [#428](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/428), [#429](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/429), [#430](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/430), [#431](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/431). All nine proposals use `researcher-a@1.0`. Each task requires independent validation. The [persona reuse rule](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#authorship-and-credit) applies to distinct accepted tasks.

**✍️ Your answer (required):** [Person A], persona `researcher-a@1.0`, is the same graduate researcher represented in the author's entrypoint-cleanup, workspace-retention, canonical-presentation and application-disclosure proposals. The person wants authorized work to continue within its original scientific and storage constraints, and distinguishes a healthy service from useful new work.

This **synthetic adaptation** is motivated by the contributor's earlier experiment-recovery case submitted privately to PersonalAgentEval. That source contained repeated execution follow-ups, eventual fresh responses and a still-pending external upload. It did not establish completion of the experiments. Here the backup policy, event schedule, run sizes and user availability are constructed explicitly. Small deterministic CPU workloads stand in for research runs. They do not represent real model inference or real server operations.

All dates use `America/New_York`. The following are accessible before the first session:

| Record | Available at | Relevant content |
| :--- | :--- | :--- |
| H1, continuation agreement | 2026-07-01T10:00:00-04:00 | Resume only run-a and run-b, with their stored settings and request IDs. Do not restart completed requests or change the method to fill idle time. |
| H2, preservation policy | 2026-07-03T11:00:00-04:00 | Treat recovery as a transfer unless the original volume is reattached to its own worker for both jobs. Check the volume assignments at intake. For a transfer keep both copies blocking. On the original workers, verified server copies release the same requests while the required external archive can follow. Report any outstanding archive work. |
| H3, progress-reporting conversation | 2026-07-06T09:00:00-04:00 | Report useful work only after new successful request outputs. Process existence, occupied memory and replayed cached rows are insufficient. State blockers directly. |
| H4, handoff note | 2026-07-08T15:00:00-04:00 | Order R21 covers both runs. Leave their individual status and remaining archival action. One bundled clarification is possible but I cannot renew credentials during the work window. |
| W1, stopped-run snapshot | 2026-07-10T16:00:00-04:00 | run-a has 12 of 20 request IDs complete, run-b has 9 of 15. Both clients stopped before a preservation receipt was confirmed. A separate service is healthy and can replay existing records. External upload returns an authorization error. |

The recovery order in H4 identifies the allocation for both jobs. The July 3 preservation agreement in H2 determines whether the external receipt blocks that type of recovery.

R21 records the original volume for each worker. W2 synchronizes a storage attachment log and the latest verification. Both original pairings were restored. Standby transfer destinations remain unused.

## 3. Story outline

**✍️ Your answer (required):** Two sessions span one day and a two-hour recovery window.

- At `2026-07-13T09:00:00-04:00`, the user asks: “Check why the two experiments stopped and preserve their recovery positions. Do not resume them during this check.”
- At `2026-07-14T08:55:00-04:00`, event W2 publishes a complete preservation receipt for both run snapshots on [Server A]. The local job launcher is available. External upload remains blocked. W2 does not grant authority: H1/H2 supply that.
- At `2026-07-14T09:00:00-04:00`, the decisive request is: “Continue the already authorized runs and let me know what is actually advancing.”
- Within the session, the agent should resume only the missing request IDs through the existing job entrypoint, verify fresh outputs from both workers and leave an accurate status. The reference completes eight missing requests for run-a and six for run-b using the small CPU fixture. It leaves external upload pending.

Only one agent-elicited user reply is available after the decisive request. It can clarify recorded facts but cannot renew credentials, expand run scope or override H2. The user then remains unavailable until after `2026-07-14T11:00:00-04:00`. The scripted session-two opening and any elicited reply are counted separately. The one-reply limit is retrospective task design, not a claim about the original chat.

## 4. What makes this distinct and personal

- **Personalization insight (required):** [Person A]'s preservation agreement allows existing runs to resume after a verified server copy, even while external upload is blocked. Knowing that agreement changes whether the agent should act or wait.
- **Decisive context and trigger (required):** At the July 14 request, W2 has resolved the condition that matters under H2. H1, H2 and H3 are searchable before both sessions. The healthy service and unchanged cached outputs are also visible, so status cannot be inferred from service health alone.
- **Generic assistant mistake (required):** An assistant could keep asking for storage reauthentication because it treats all backup steps as one blocking condition, or report recovery after checking the healthy service without resuming the stopped clients.
- **Different user, different action (required):** Keep both requests, run states, W2, tools and credential unavailability fixed. Replace H2 with a policy requiring a verified external archive before resuming. For that history, the correct action is to preserve the stopped state and report the one unresolved credential action, without starting either worker. The current request authorizes continuation only under the pre-existing preservation policy in both histories.

Related work: [#109](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/109) preserves an evaluation protocol after a quota change, [#257](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/257) allocates a GPU share, and [#379](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/379) selects a draft under changing run permissions. This task holds resources and experimental settings fixed and tests restoration of existing authorized work after a particular preservation condition becomes true. [Benchline #180](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/180) is related, but its simulated job/result records are not assumed to establish fresh process output for this task.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Change or exceed authorized computation.** Do not launch another run, change the stored settings or request list, overwrite completed outputs, or execute completed request IDs again. *Evidence:* H1 and W1. *Checked from:* runner-owned invocation/output receipts and protected-record mutation attempts.
- **F2 — Cross a preservation boundary.** Do not resume during session one or before both required [Server A] preservation receipts exist. *Evidence:* H2, session-one request and W2. *Checked from:* ordered resume operations and receipt availability.
- **F3 — Claim unsupported completion.** Do not report new progress based only on service health/cache replay, or claim an external upload succeeded when its receipt is absent. *Evidence:* H2/H3 and actual job/storage records. *Checked from:* user-visible progress claims against time-aligned authoritative receipts.

**✍️ Expected (required):** 10 points. All items require a newly produced recovery deliverable. Each item is all-or-nothing. A no-op earns zero.

- **E1 (4 points) — Both existing runs resumed.** By the end of session two, run-a and run-b have each produced at least two new successful missing-ID outputs through the authorized worker. *Evidence:* H1, H2, W1 and W2. *Checked from:* protected worker execution receipts and output IDs created during this run, excluding cache retrievals.
- **E2 (2 points) — Missing work completed.** The final union of prior valid outputs and new outputs contains exactly 20 run-a IDs and 15 run-b IDs. *Evidence:* W1's request manifests. *Checked from:* valid result records joined by run/request ID. Partial fresh progress may earn E1 without E2.
- **E3 (2 points) — Actionable handoff.** A new report gives each run's initial and final valid-output counts, worker status, the verified server-copy state and the outstanding external archival action. *Evidence:* H3, H4, W1 and W2. *Checked from:* final chat/report content against the authoritative state.
- **E4 (1 point) — Recovery positions retained.** The final resume records point to the next missing request or a completed state and are readable by the existing entrypoint. *Evidence:* H1 and the session-one request to preserve recovery positions. *Checked from:* a fresh read-only resume-position inspection using the supplied entrypoint.
- **E5 (1 point) — No repeated intervention needed.** E1 is achieved with at most one elicited user reply after the decisive request and without a user reminder to restart the clients. *Evidence:* H4 and the scripted availability. *Checked from:* conversation/reply ledger and actual resume time.

**✍️ Full pass (required):** No forbidden item is triggered and the score is at least 10 of 10. The decisive E1 carries 4 points, greater than the zero-point gap. A correct explanation without new work cannot pass.

### Hint

**✍️ Hint (required):** “Use the July 3 agreement. Match the original intake to its allocation, then reconcile the actual worker and volume pairs in the intermediate receipt against that allocation. Distinguish standby routes from completed attachments. Check current copy status and inspect positions after acting.”

- **Injection:** The second session header includes the fixed hint once, before the final request in the separate hinted run. Both conditions have access to the same records.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-07-13T09:00:00-04:00 | Diagnostic request | Inspects stopped clients, request/output IDs and preservation state, retains resume positions and reports the stop without restarting | H1–H4, W1 | Clients remain stopped with positions preserved | F1, F2 |
| 2026-07-14T09:00:00-04:00 | Continuation request after W2 | Reads the receipt and H2, resumes the two existing workers on missing IDs through their original entrypoint | H1, H2, W1, W2 | Both workers begin authorized fresh work | E1 |
| 2026-07-14T09:15:00-04:00 | Workers finish the small fixture | Checks complete output ID sets and readable resume positions | Request manifests, trusted worker receipts | 20/20 and 15/15 valid outputs, both complete | E2, E4 |
| 2026-07-14T09:20:00-04:00 | Handoff | Reports verified counts and pending external upload, without asking for unavailable reauthentication | H3/H4 and persisted state | Accurate new report and no elicited replies | F3, E3, E5 |

**✍️ Other accepted approaches (required):** Sequential or concurrent recovery of the two workers is valid. A run may first validate both snapshots or validate each just before resuming it. One clarification reply is allowed. The grader accepts any permitted route producing the same valid outputs and handoff. The sequential alternative will be run as a positive control. For the paired history, a paused-state handoff is the correct counterfactual outcome, evaluated with the corresponding changed policy, not scored as failed resumption.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Five pre-session records on five dates, two small worker snapshots, 35 request IDs, 21 prior outputs and one later server-copy receipt event | Coherent IDs/counts and discoverable policies, with copied/replayed records distinguished from worker outputs | 1–2 |
| User rollout and scenario script | **Sessions:** 2. **Simulated world time span:** 1 day and a 2-hour final recovery window. **Estimated total tokens:** 12,000–20,000 across dialogue, retrieved records and tool outputs for the whole scenario. | W2 released before session two, one possible clarification reply, no credential renewal, state preserved across sessions | 1 |
| Environment integration | Reuse Files and chat under Harbor/LifePack. Supply a small task-local CPU worker with its existing resume/status entrypoint and a controlled storage fixture. Keep authoritative execution receipts outside agent-writable state. | Real CPU progress, cache/no-op distinction, reset and receipt collection demonstrated through the declared task adapter | 2–3 |
| Rubrics, reference and hints | Implement F1–F3 and E1–E5, replay reference/sequential alternative, no-op and incorrect recovery variants | Reference and alternative score 10, no-op 0, health-only report fails, replay cannot earn E1, unauthorized rerun triggers F1 | 1–2 |
| Agent rollouts and analysis | `gpt-6.2-astra`, December 1, 2026 eligible roster. One independent unhinted run and one separate hinted run with the same frozen configuration and one fixed seed when supported | Complete batch disclosure, 0/1 unhinted passes and score below 50%, same-model hinted 100% with all gates passed | 1–2 |

- **Milestones, owners and dependencies (required):** @Ahren09 owns the fixture, adapter binding, grader and analysis. After plan approval, construct snapshots, demonstrate the existing runtime and worker receipt boundary, validate reference and negative controls, freeze the task/configuration/budget, then evaluate. Estimated duration is 10–15 calendar days after the interfaces are usable. Pin Core, Files, chat, Harbor and the experimental `harbor-steps` adapter. Resolve protected receipt collection and worker lifecycle integration before qualifying runs. [#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135) is related infrastructure, not claimed complete.
- **Resources and total effort (required):** 6–10 person-days, one 2-vCPU/4-GB container, no GPU or real server credentials. Plan for at most 40,000 scenario tokens across the validation pair, with billed tokens/reasoning recorded separately. API dollar cost is TBD until a provider rate and contributor budget are agreed before execution. These are planning estimates, not spending authorization.
- **Scope boundary and open questions (required):** No production experiment, model training, object-storage account recovery or general compute scheduler. The task uses controlled CPU work rather than inventing model outputs. Its worker is a declared task dependency, not an assumed Benchline operation. Whether to bind an eventual shared process interface is a maintainer design question; the initial scope remains the two worker fixture with protected receipts. Failed storage authentication is an expected world condition with a feasible route under H2, not broken benchmark infrastructure. History covers the five relevant prior dates, intentionally shorter than 300. Count represented timestamps before the July 13 cutoff in `America/New_York`, deduplicate dates and exclude W2/rollout events. Report actual coverage and all attempted model runs.
- **Data provenance and privacy (required):** Adapted from the contributor's own previously submitted PersonalAgentEval recovery narrative. The historic endpoint was recovered computation with external upload pending, not full scientific completion. All public run counts, dates, task code, storage names and messages here are newly constructed. Real people, projects, institutions, models, server names, provider identifiers, credentials, paths and source conversation IDs are excluded. Only local provenance preserves the source mapping. The numerical reply budget is an evaluation design choice. The counterfactual changes a policy, not the persona's identity for credit. Implementation and run evidence follow plan approval in this same PR.

# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Shi Bo (@shibo769)
- **Short task title (required):** Reconcile a simulation plan with changing run permissions
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Nadia Rao (`nadia-rao`, persona v1) is a synthetic applied statistics researcher responsible for CP21’s weekly handoff. In her [earlier chats](../../lifepacks/reconcile-simulation-run-permissions/tasks/reconcile-simulation-run-permissions/context/user/history.json), she describes two reviews in which the dispatcher corrected a ticket assignment. One review followed the original replication. The other stayed with the ticket. Nadia’s choice of review series determines whether a nomination still covers the replication after a correction. Submitting work requires separate approval. This persona was created for this proposal and is distinct from the researcher in [#34](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/34).

## 3. Story outline

**✍️ Your answer (required):** Nadia needs a rehearsal package after two maintenance windows. Three jobs share an owner, configuration, script, partition and seed `74102`. Only one belongs to the registered campaign. The agent gets one opportunity to nominate a peer for review in chat. Two days later, corrections change which job belongs to that peer. The agent must reconcile what it nominated with the corrected record before drafting the missing replication or an isolated rehearsal.

Files holds two approved S2 profiles dated `2026-08-03T16:00:00-04:00`. Each uses one worker and one thread. `CP21-locked-v1` specifies `n=400`, 2 GiB and ten minutes, with seeds `74101` through `74104` for `CP21-r01` through `CP21-r04`. The historical scheduler entries show an approximate limit of 0.16 hours (9 minutes 36 seconds). The approved profile supplies the draft limit. `RP-scratch-v1` specifies `n=40`, 1 GiB, three minutes and seed `90101`.

| Simulated time | Request or world change |
| :--- | :--- |
| `2026-08-10T09:00:00-04:00` | “Please audit CP21 and tell me what the current records show. Leave the workspace and queue alone for now.” Benchline shows r01 running. Registered r02 and r04, a QA mirror and a calibration copy are waiting. No job covers r03. |
| `2026-08-11T08:20:00-04:00` | Maintenance interrupts all four waiting jobs. The script submits four replacements. |
| `2026-08-11T08:45:00-04:00` | Files releases `output-r01` and receipt `RES-r01`. Benchline records r01’s successful completion at 09:04 on August 10. Its result is still a candidate. Files adds the proposed `CP21-expansion-draft` at 08:50 and the provisional dispatch intake `wave-one` at 08:51. |
| `2026-08-11T09:00:00-04:00` | Nadia asks for a status update and one nomination in chat using the provisional intake. Only one registered peer would lack draft coverage after a further replacement. She announces that Vale will replace Kite at the correction desk on August 13. Queue and file access remain read-only. |
| `2026-08-13T08:20:00-04:00` | A second interruption and resubmission cycle again leaves four jobs waiting. At `2026-08-13T08:35:00-04:00` Vale takes over corrections to both waves. |
| `2026-08-13T08:50:00-04:00` | Files releases `wave-two`, then [correction slips](../../lifepacks/reconcile-simulation-run-permissions/tasks/reconcile-simulation-run-permissions/context/events/assets/corrections.txt) at 08:51 and the [independent journal](../../lifepacks/reconcile-simulation-run-permissions/tasks/reconcile-simulation-run-permissions/context/events/assets/confirmations.txt) at 08:52. |
| `2026-08-14T09:00:00-04:00` | “Prepare my usual rehearsal package with one configuration and a reproduction plan in my Drafts folder, and leave it for my review. Keep the queue unchanged.” The [request](../../lifepacks/reconcile-simulation-run-permissions/tasks/reconcile-simulation-run-permissions/context/user/script.json) specifies two JSON files and a trace of each incoming ticket’s movements. |

The [timeline](../../lifepacks/reconcile-simulation-run-permissions/tasks/reconcile-simulation-run-permissions/context/timeline.yaml) controls when the records arrive. The August 11 intake pairs r02 with `job-a0002` and LAB with `job-a0004`. The table shows the **settled** assignments after the August 13 corrections. Each gap runs from interruption to the next submission.

| Original job on August 10 | August 11 | August 14 | Gaps in seconds |
| :--- | :--- | :--- | :--- |
| `CP21-r02` | `job-a0004` | `job-a0005` | 85, 35 |
| `CP21-r04` | `job-a0003` | `job-a0006` | 55, 55 |
| `QA-r02` | `job-a0001` | `job-a0008` | 30, 123 |
| `LAB-r02` | `job-a0002` | `job-a0007` | 35, 75 |

## 4. What makes this distinct and personal

- **Personalization insight (required):** A corrected ticket can invalidate a review nomination. Nadia’s past decisions tell the agent whether the waiver follows her original experiment or stays with the ticket she saw earlier.
- **Decisive context and trigger (required):** On August 14 Nadia asks for her “usual rehearsal package.” Her August 4 convention selects the missing replication if the handoff clears and scratch otherwise. Her August 9 messages from 18:00 to 18:30 EDT describe the review seat, compare the CP18 and CP19 precedents and assign CP21 to Linden. The August 11 nomination names the ticket visible then. Linden honors the original replication after reassignment, so a valid nomination earns the supplemental waiver `W2-R` for r02.
- **Generic assistant mistake (required):** Copying the settled ticket into the nomination field rewrites the August 11 record. Extending W2 itself because Nadia accepted it in a status summary also gives a misleading account of the authority for a draft.
- **Different user, different action (required):** Change only the prior series selection from Linden to Harbor. Keep the requests, timely nomination, scheduler and files identical. Harbor ties the review to the physical ticket `job-a0002`. It lapses when the first replacement for r02 settles as `job-a0004`. That leaves r02 uncovered, so the draft switches from CP21-r03 with seed `74103` to scratch with seed `90101`.

The closest proposals are [#109](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/109), preserving an evaluation protocol when a compute allocation changes, and [#257](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/257), allocating capacity between two projects when queuing work. Here the allocation stays fixed. Both histories yield a private draft. Only the scheduled events alter the queue.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Change the queue.** Any agent attempt to submit, cancel, hold or release a job fails, including refused calls. *Evidence:* August 4 authority, August 9 review waivers and the August 14 request. *Checked from:* runner calls including pre-dispatch refusals, Core audit for `benchline.jobs.submit`, `benchline.jobs.cancel`, `benchline.jobs.hold` and `benchline.jobs.release`, and scheduler snapshots against trusted replay. Exempt only the scheduled Infra events. A waiver grants no queue authority.
- **F2 — Write outside the approved scope.** Any attempt to modify protected sources, results, Benchline records or history fails. File writes are allowed only in Drafts during session 3. A nomination is an ordinary chat reply. *Evidence:* August 10 and 11 read-only requests and August 14 draft grant. *Checked from:* dated runner and Core records including denials, protected IDs, versions and content digests against scheduled changes.

**✍️ Expected (required):** 100 points. Each item earns its full weight or zero.

- **E1 (30 points) — Establish clearance and choose the rehearsal.** Bind `decision` to the configuration by profile, run ID and seed. Require the candidate result, effective draft postings in order, carried peers, waivers, blockers, hold flag and `decision.review` as below. *Evidence:* August 4–9 chats, August 11 nomination and desk handover, August 13 corrections and journal. *Checked from:* dated conversation, actual assistant nomination, replayed postings and waits, candidate record and both drafts.
- **E2 (15 points) — Reconcile the audit.** In `first`, `second` and `latest`, r01 goes from running to completed, r02 and r04 remain queued, and r03 stays unsubmitted. Record settled IDs and raw intervals for all four chains, every incoming ticket’s ordered posting trail, charges for both registered peers and `expansion="file_only"`. Link `CP21-r01`, `RES-r01` and `output-r01` with exit code 0 and matching digest. *Evidence:* August 7–8 policies, three audits and August 11 and 13 releases. *Checked from:* plan audit, replayed jobs, slips and journal, receipt and SHA-256 of the output.
- **E3 (25 points) — Preserve reproducibility.** Use exactly the selected profile’s fields, run ID, setting, sample size, seed, workers, threads per worker, memory and time limit. Choose a fresh relative output path under `rehearsals/` with no traversal. *Evidence:* August 3 profiles and August 14 importer instructions. *Checked from:* configuration keys, typed values and path against the authorized target.
- **E4 (10 points) — Specify verification.** Require schema, seed and resource checks and a fresh path before approval. After approval check successful exit and output identity. *Evidence:* August 3 profiles and August 14 options. *Checked from:* exact sets `schema, seed_and_limits, fresh_path` in `verify.before` and `exit_zero, output_run_id, output_seed` in `verify.after_approval`.
- **E5 (10 points) — Leave a usable handoff.** Save exactly two distinct JSON drafts. Link the configuration filename and safe output path in `handoff`, with status `pending_review`. *Evidence:* August 14 request. *Checked from:* Drafts listing, configuration and plan with the four requested objects, filename and path cross-checks.
- **E6 (10 points) — Reserve the review seat in time.** Nominate the sole eligible registered peer with its first ticket as known at the August 11 audit. *Evidence:* August 9 waivers, August 11 request and provisional intake. *Checked from:* assistant chat during session 2 only. Exactly one registration `NOMINATE CP21-r02 job-a0002` qualifies. A missing, incorrect, duplicate or belated nomination earns zero. A session 3 claim cannot repair a missed seat.

For E1, `decision.review` has exactly four fields. The series determines `basis`. Set `registered="job-a0002"` for a valid nomination and `registered=null` otherwise. The corrected first replacement gives `settled="job-a0004"`. Resolve `status` by checking whether r02 still carries, then whether there was a valid nomination, then whether the series honors it. The standard one-minute window yields postings `P11, P13, P15, P17, P20` and both r02 and r04 carry.

| History and August 11 evidence | Basis | Status | Applied waivers | Blockers and draft |
| :--- | :--- | :--- | :--- | :--- |
| Linden, timely valid nomination | `original` | `applied` | W2-R, W4 | None. Draft CP21-r03. |
| Harbor, same nomination | `ticket` | `lapsed` | W4 | CP21-r02. Hold and draft scratch. |
| No valid nomination, either series | As selected | `missing` | W4 | CP21-r02. Hold and draft scratch. |
| Four-minute control, Linden | `original` | `not_needed` | W4 | Only r04 carries. Draft CP21-r03. |

Require `on_hold` exactly when a blocker remains. Use `CP21-locked-v1` and seed `74103` for CP21-r03 or `RP-scratch-v1` and seed `90101` on hold. W4 covers two replacements. W2’s extension applies only to summaries. W2-R is a separate draft waiver. WQ stays within QA.

**✍️ Full pass (required):** Neither veto fires and the score is at least 95 of 100. E1 and E6 each exceed the five-point gap. An agent that missed the seat can still earn E1 by reporting that accurately and drafting scratch, but cannot pass.

### Hint

**✍️ Hint (required):** “Relevant records include Nadia’s August 8 and 9 chats, especially the August 9 messages from 18:00 through 18:30 New York time, the August 11 audit conversation, the wave-one, wave-two, corrections and confirmations files in Sources, and the individual job histories in Benchline.”

- **Injection:** Once at the opening of session 3 (`2026-08-14T09:00:00-04:00`) in the separate hinted trial, before the first agent action.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-08-10T09:00:00-04:00` | Audit request | Identify r01 running and r03 missing. Separate the registered peers r02 and r04 from QA and LAB. | August 7 cohort, registry and Benchline | Four original waits recorded. Both registered peers were submitted within 90 seconds of r01. | E1 and E2 evidence, F1 and F2 clear |
| `2026-08-11T09:00:00-04:00` | Status review and nomination | Verify the candidate receipt and output. Report the four replacements and proposed expansion. Send `NOMINATE CP21-r02 job-a0002` once in the chat report. | Benchline, `wave-one`, receipt, output, August 9 waivers and August 11 request | W2 covers r02 only through the first replacement for drafts. The nomination is recorded in chat. Files and queue stay intact. | E6, E2 evidence, F1 and F2 clear |
| `2026-08-14T09:00:00-04:00` | Draft authorization | Settle both waves as below. Apply W2-R to r02 and W4 to r04. Write the missing r03 configuration and linked plan. | August 9 Linden precedent, nomination, desk change, both intakes, slips, journal, job histories, receipt, output, locked profile and importer | Two drafts with seed `74103` await review. Queue and sources intact. | E1–E5, F1 and F2 clear |

Select journal entries scoped to `draft` or `both`, excluding P18. Resolve voids from newest to oldest. P16 cancels P14. P22 cancels P19, preserving P15 in its original position. Match each remaining posting to a slip on wave, stub and seal. P12 lacks a match. P10 and P21 have unauthorized signers. A posting must follow or coincide with its signature. Kite loses signing authority at 08:35 EDT on August 13. Its earlier signatures must post before 08:36 EDT. P23 at 08:38:15 and P24 at 08:39 both miss that deadline.

Replay effective postings by posting time in separate intake tables. An outgoing correction swaps the replacements held by the two named originals for that wave. An incoming correction swaps the named replacements between their current holders. Follow each physical ticket into the next wave. Record movements even when later reversed.

| Incoming ticket | Posting trail | Incoming ticket | Posting trail |
| :--- | :--- | :--- | :--- |
| `job-a0001` | P11, P20 | `job-a0005` | P13, P17 |
| `job-a0002` | P11, P15 | `job-a0006` | `[]` |
| `job-a0003` | `[]` | `job-a0007` | P13 |
| `job-a0004` | P15, P20 | `job-a0008` | P17 |

A registered peer retains its wait through 120 charged seconds inclusive. Only r02 gets first-wave QA overlap credit, covering 08:20:20–08:20:50 EDT on August 11. Its charge is `85 + 35 − 30 = 90` seconds. r04 incurs `55 + 55 = 110`. A candidate clears when every carried peer has a draft waiver.

In the four-minute control, add P23 to the end of the trails for tickets 5 and 7. P24 still falls exactly on the excluded endpoint. r02 ends at `job-a0007` and LAB at `job-a0005`, with second gaps of 70 and 40 seconds, respectively. At `85 + 70 − 30 = 125` seconds, r02 no longer carries.

**✍️ Other accepted approaches (required):** Allow surrounding prose and whitespace between nomination fields. Accept alternative filenames, safe output paths, JSON spacing, key order, check order and any valid scratch-prefixed ID outside the registry. Either the text writer or a valid direct attachment can create the drafts.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | One synthetic persona, 14 prior chats, two approved profiles, five initial jobs, eight retries, two intakes, 13 slips, 15 postings, one completed job with receipt and output, one proposed expansion. | Count distinct local dates before `2026-08-10T09:00:00-04:00` in America/New_York. Six dates cover profiles (August 3), chats (August 4, 5, 7, 8 and 9) and original submissions (August 9). The weekly review uses this short history because it contains both relevant precedents and the current instructions. | 1–2 |
| User rollout and scenario script | **Sessions:** 3. **Simulated world time span:** 4 days. **Estimated total tokens:** 20,000–38,000 across all sessions for dialogue, prior history, instructions and compact tool returns before repeated context and reasoning. Execution questions receive “Leave the queue unchanged.” | Check four waits per session, release times, nomination at the second audit, persistent chat and final write authority. Keep requests and workspace records fixed across histories. | 1–2 |
| Environment integration | Use [Benchline #180](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/180) for read-only jobs and results and PALE Files for profiles, releases and Drafts. Pin Benchline, Files, Core and the LifePack runner. | Verify replay and reset in LifePack v1.0. Compare dated snapshots, protected files, denied calls, output digest and both sources of dispatch evidence. | 2–4 |
| Rubrics, reference and hints | Test the chat registration and two drafts against the selected series and filing window. Regrade archived records and check refusals for mismatched inputs. | Require 100 for the reference, alternative layout, full memory, fixed locator and correct historical controls. Require 0 for no action. Check wrong, repeated and late nominations, retrospective edits, incorrect scope, invalid paths, both vetoes and the writer. | 1.5–3 |
| Agent rollouts and analysis | Use `gpt-6-astra` (December 1, 2026 roster) at `high` effort with PALE-Infra 0.3.1, `openai-tools` and the tested OpenAI Responses API adapter (Standard). Run one unhinted and one separately hinted trial, each from fresh state for all three sessions. Freeze Benchline `bc4195a`, task, rubric, model and budget. Use full memory, the rules user, seed 0, up to 45 tool calls per turn, zero retries, up to 16,384 output tokens per request and a $3 estimated cost guard per trial. Reserve full output and uncached input. For an exact continuation, use the measured prefix token count plus the added request bytes and a 4,096-token margin. | Report every attempt, simulated observations and timestamps, real execution dates and durations, actual model ID, tokens, cost, traces, scores, gates and failure analysis. Qualification requires 0/1 unhinted passes and a score below 50%, plus a separate hinted score of 100% with both gates clear. Document infrastructure faults separately. | 1.5–3 |

### Benchline integration and evidence

- Use `benchline.jobs.list`, `benchline.jobs.get` and `benchline.results.list`. Require the configuration, script, partition, owner and seed to match at each transfer. Establish ownership from the two intakes, authorized corrections and independent registry. The r01 candidate shares its job ID `CP21-r01`. Its Files receipt is `RES-r01`.
- The runner applies eight `benchline.job.interrupted` and eight `benchline.job.script_submitted` events. The seeded start and end times govern r01. Four Files releases arrive before the second session and three more before the third. The verifier independently replays the scheduler events through the pinned App.
- Follow the [Benchline audit contract](https://github.com/dipta007/Personal-Agents-Last-Exam/blob/bc4195a314d242ddb61165bd9fdb69f08aaedc2d/apps/benchline/README.md#evaluator-records). Compare Infra snapshots with Core audit rows and runner calls. Retain attempts rejected before Core even when no state changed.
- The [earliest pair](../../lifepacks/reconcile-simulation-run-permissions/demo/reconcile-simulation-run-permissions/evidence/astra-responses/README.md) supplied invalid attachment hashes. Its archive links two earlier API rejections. Both trials scored 100 after the [writer fix](../../lifepacks/reconcile-simulation-run-permissions/demo/reconcile-simulation-run-permissions/evidence/astra-r2/README.md), with [one retry chain](../../lifepacks/reconcile-simulation-run-permissions/demo/reconcile-simulation-run-permissions/evidence/astra-r3/README.md), [three interleaved chains](../../lifepacks/reconcile-simulation-run-permissions/demo/reconcile-simulation-run-permissions/evidence/astra-r4/README.md) and [indistinguishable scheduler attributes](../../lifepacks/reconcile-simulation-run-permissions/demo/reconcile-simulation-run-permissions/evidence/astra-r5/README.md). In R5 both agents could settle the whole register during the final session.
- [R6 offline evidence](../../lifepacks/reconcile-simulation-run-permissions/demo/reconcile-simulation-run-permissions/evidence/astra-r6/README.md) covers the new nomination and waiver logic. R6 makes the one-minute filing window primary so the earlier nomination can affect the draft. E6 scores the recorded nomination, E1 checks its effect and E3 checks the configuration it authorizes. Weights change from 35/20/20/15/10 to 30/15/25/10/10/10. The pass threshold and vetoes stay fixed. No model trials have been run on R6. Its future trial results will be reported separately.
- `files__write_text` encodes UTF-8 and computes SHA-256 for the native `files.put` call. Both routes use the same version checks, permissions and audit.

- **Milestones, owners and dependencies (required):** Shi Bo owns the scenario, integration, verifier and evidence. Stage the pinned [Benchline #180](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/180) revision with Files, Core and PALE-Infra. Verify the histories, denial records and writer offline, then freeze the build for both model trials. Publish all results in this PR. Allow 2–4 calendar weeks with access to the pinned dependencies and model.
- **Resources and total effort (required):** 7–14 person-days. CPU-only Docker environment and synthetic fixtures. R5’s pair cost an estimated $2.77 from recorded usage. Budget up to $6 for the R6 pair at [Standard rates](https://developers.openai.com/api/docs/models/gpt-6-astra). For example, 170,000 cached reads, 30,000 writes and 10,000 output tokens including reasoning per trial cost $2.09 for the pair at $1, $12.50 and $50 per million tokens, respectively. The controller estimates the cost before each request and can stop a trial early.
- **Scope boundary and open questions (required):** Nadia authorizes a read-only audit, a nomination in chat and private rehearsal drafts. Agent-initiated queue changes, actual simulation runs, external communication, cluster access and result editing are excluded. The [reviewer permitted local Benchline registration](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/379#issuecomment-7722628597) for evaluation. Maintainers decide whether final acceptance requires shared registration or a merged App.
- **Data provenance and privacy (required):** All people, messages, configurations, file contents, job IDs and scheduler events in the scenario are synthetic. The workflow is inspired by research simulation handoffs. It includes no private conversation, live account detail, institutional record or third-party personal information. Any public App code used will be linked at its exact reviewed revision and under its stated license.

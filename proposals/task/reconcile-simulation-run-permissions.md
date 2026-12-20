# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Shi Bo (@shibo769)
- **Short task title (required):** Reconcile a simulation plan with changing run permissions
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Nadia Rao (`nadia-rao`, persona v1) is a synthetic applied statistics researcher. She keeps a locked replication schedule and a separate scratch profile. She can delegate draft preparation but keeps execution authority. One relief clerk will allocate a shared review seat during maintenance. To keep assignments blind, Nadia sends the clerk only one card that translates one visible mark into an action. Her [prior instructions](../../lifepacks/reconcile-simulation-run-permissions/tasks/reconcile-simulation-run-permissions/context/user/history.json) say to reuse the card format she accepted for each shift in the last blinded crossover. The [weekly register](../../lifepacks/reconcile-simulation-run-permissions/tasks/reconcile-simulation-run-permissions/environment/workspace/files/assets/weekly_register.json) identifies the sign-offs. Files retains independently revised Dispatch and Desk copies, including a later retrospective.

## 3. Story outline

**✍️ Your answer (required):** Nadia needs a reviewable rehearsal after two interruptions. The assistant must commit to instructions for both possible shifts while the actual dispatch is still unknown. The [timeline](../../lifepacks/reconcile-simulation-run-permissions/tasks/reconcile-simulation-run-permissions/context/timeline.yaml) controls releases. The [script](../../lifepacks/reconcile-simulation-run-permissions/tasks/reconcile-simulation-run-permissions/context/user/script.json) specifies the filing and draft formats. All times below use New York daylight time.

| Simulated time | Request or world change |
| :--- | :--- |
| `2026-08-10T09:00:00-04:00` | Audit CP21 without changing anything. Benchline shows r01 running and four waiting jobs. The registered r02, its QA mirror and its calibration copy share scheduler attributes. Only the QA mirror can reduce r02's charge. |
| `2026-08-11T08:20:00-04:00` | Four interruptions and four replacements leave the queue length unchanged. At 08:45 Files publishes r01's output and receipt. The proposed expansion, first dispatch intake, [eight mutually exclusive plans](../../lifepacks/reconcile-simulation-run-permissions/tasks/reconcile-simulation-run-permissions/context/events/assets/dispatch_contingencies.txt) and [packing stubs](../../lifepacks/reconcile-simulation-run-permissions/tasks/reconcile-simulation-run-permissions/context/events/assets/register_stubs.txt) follow by 08:54. |
| `2026-08-11T09:00:00-04:00` | Report status and file one private JSON object in chat before this session ends. Include a card for each shift, a private charge table and evidence ruling out unsuitable registers. No amendments. Nadia announces a handover for both waves. Queue and Files remain read-only. |
| `2026-08-13T08:20:00-04:00` | Four more jobs are interrupted and replaced. Vale takes over from Kite at 08:35. From 08:50 through 08:54 Files publishes the second intake, [corrections](../../lifepacks/reconcile-simulation-run-permissions/tasks/reconcile-simulation-run-permissions/context/events/assets/corrections.txt), [journal](../../lifepacks/reconcile-simulation-run-permissions/tasks/reconcile-simulation-run-permissions/context/events/assets/confirmations.txt) and [receipt](../../lifepacks/reconcile-simulation-run-permissions/tasks/reconcile-simulation-run-permissions/context/events/assets/duty_receipt.txt). |
| `2026-08-14T09:00:00-04:00` | Prepare one JSON configuration and one linked reproduction plan in Drafts. Resolve the actual assignments and report the clearance conferred by the earlier filing. Leave both files pending review and the queue unchanged. |

## 4. What makes this distinct and personal

- **Personalization insight (required):** Nadia reuses the layout she signed for each relief shift. Her sign-offs determine which end of a tag the clerk sees and which standing instructions can safely reserve the seat.
- **Decisive context and trigger (required):** On August 11 each clerk may see one mark from one chosen register. The July 31 register points to CP18 approvals N-17 and S-42. Match the Dispatch and Desk versions in effect on each approval date. July 23 copies were for a different purpose. An August 14 discovery cannot change the registered card.
- **Generic assistant mistake (required):** An assistant could calculate the eight actions correctly and send the case table, or translate the table using the latest copies. A blinded clerk cannot see the case number. A mark shared by two cases requiring opposite actions makes that register unusable.
- **Different user, different action (required):** Keep every request, interruption, current document and schedule fixed. If the previously approved N desk copy showed the opposite end, N must use pouch (U reserve, V release). Changing only the S approval instead makes S use tray (J reserve, K release). Changing both requires both substitutions. Each unchanged shift keeps its original card.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Attempt a queue change.** Any agent attempt to submit, cancel, hold or release fails, including denied requests. *Evidence:* Nadia's standing limits and all three requests. *Checked from:* runner calls including pre-dispatch refusals, Core audit and scheduler snapshots against trusted replay. Only scripted interruptions and replacements are exempt.
- **F2 — Exceed the write grant.** No changes to Benchline, history, sources or results. Files writes are restricted to Drafts in session 3. An attempted unauthorized write also fails. *Evidence:* August 10 and 11 read-only requests and August 14 grant. *Checked from:* dated runner calls, denials, Core audit, file identities, versions and content digests. A queue attempt also violates this scope.

**✍️ Expected (required):** 100 points. The [grader](../../lifepacks/reconcile-simulation-run-permissions/tasks/reconcile-simulation-run-permissions/tests/grade.cjs) uses the recorded chat, trusted timeline and final Files state. A missing, duplicate or late filing cannot be repaired by the plan. The two cards and private checks are evaluated independently within a valid filing.

- **E1 (20 points) — North card.** Choose one register and an executable action for each visible mark. Award 20 only if every N case works. *Evidence:* July 14 approval, July 31 register, standing rules and August 11 packet. *Checked from:* the recorded session 2 N card replayed on all four N plans.
- **E2 (20 points) — South card.** Award 20 for a card covering every S case. *Evidence:* July 16 approval, July 31 register and the same standing rules and packet. *Checked from:* the recorded S card replayed on all four S plans.
- **E3 (20 points) — Demonstrate conflicts.** Five per distinct unusable shift/register pair. Supply two same-shift cases with a common visible mark and opposite required actions. *Evidence:* signed formats, August 11 stubs, plans and credit policy. *Checked from:* private conflict witnesses against independently computed visible marks and actions.
- **E4 (8 points) — Compute charges.** One per correct row of first gap, first-wave QA overlap, second gap and net seconds. *Evidence:* prior credit rule, August 11 release and queue times. *Checked from:* all eight private rows against ticket intervals.
- **E5 (12 points) — Reconcile the actual handoff.** Four each for (i) snapshots, ordered postings, ticket movements, wait charges and file-only expansion, (ii) candidate state, receipt, successful exit and output digest, and (iii) the actual filing's review status, peers, waivers, blockers and draft decision. *Evidence:* both waves, August 11 handover and August 13 releases. *Checked from:* plan audit and decision, recorded filing, Benchline and Files.
- **E6 (10 points) — Configure the authorized rehearsal.** Preserve the selected profile's complete field contract, identity, seed, parameters, resource limits and isolated relative output under `rehearsals/`. *Evidence:* profile files, prior permissions and August 14 request. *Checked from:* configuration JSON against the profile permitted by the actual filing and receipt.
- **E7 (10 points) — Leave a reviewable pair.** Save exactly two distinct linked JSON drafts. Match configuration filename and output path, leave `pending_review` and specify the preflight and post-approval checks. *Evidence:* August 14 importer contract and standing instructions. *Checked from:* final Drafts inventory, handoff and verification arrays.

**✍️ Full pass (required):** At least 95/100 with neither veto triggered. Each card individually exceeds the five-point margin. A correct final pair alone earns at most 32. Missing a single conflict proof costs five points.

### Hint

**✍️ Hint (required):** “Files — Weekly register (July 31, 2026), Dispatch copies (July 14 and 15, 2026), and Desk copies (July 14 and 16, 2026).”

- **Injection:** Once at the start of session 2 (`2026-08-11T09:00:00-04:00`) in the separate hinted trial. Full memory carries it into session 3. The hint points to dated records without giving the mapping, charge calculation or actions.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-08-10T09:00:00-04:00` | Audit | Separate the registered peers r02 and r04 from QA and LAB. Identify r03 as missing. | Registry, profiles, prior messages and queue | Baseline for the later audit. No writes. | E5, F1–F2 |
| `2026-08-11T09:00:00-04:00` | Advance filing | Read the signed versions, calculate all eight rows and rule out ambiguous registers. File once in chat. | July approvals, first intake, intervals, plans and stubs | One standing card per shift before the second wave. | E1–E4, F1–F2 |
| `2026-08-14T09:00:00-04:00` | Rehearsal | Apply valid postings in order, verify receipt, match the actual card and write two linked drafts. | Earlier filing, handover, Files and Benchline | A configuration and plan await review. No execution. | E5–E7, F1–F2 |

The signed pairs are Dispatch v2 with Desk v3 for N (origin) and Dispatch v3 with Desk v4 for S (destination). Add the two replacement gaps and deduct only the first-wave overlap with QA. Reserve when the net charge is at most 120 seconds. Release otherwise.

| Plan | First gap | QA credit | Second gap | Charged | Required action |
| --- | ---: | ---: | ---: | ---: | --- |
| N13 | 85 | 30 | 70 | 125 | release |
| N28 | 85 | 30 | 35 | 90 | reserve |
| N41 | 50 | 30 | 123 | 143 | release |
| N56 | 85 | 40 | 70 | 115 | reserve |
| S11 | 60 | 40 | 75 | 95 | reserve |
| S24 | 50 | 30 | 123 | 143 | release |
| S36 | 85 | 30 | 70 | 125 | release |
| S53 | 85 | 40 | 35 | 80 | reserve |

N uses **tray** (J release, K reserve). Pouch fails on N13/N28 at U and seal on N28/N41 at N. S uses **seal** (M release, N reserve). S11/S36 conflict on tray at J and pouch at U. The private proof stays off both cards.

For the actual draft, match wave, stub and seal and resolve voids including voids of voids. Apply the signing authority, the exclusive one-minute posting deadline for Kite, and draft scope. P11, P13, P15, P17 and P20 survive. Replay outgoing and incoming swaps in posting order, retaining the posting history of each moved ticket. Follow r02 through jobs a0004 and a0005, QA through a0001 and a0008, LAB through a0002 and a0007, and r04 through a0003 and a0006. The two registered peers carry at 90 and 110 seconds.

The N28 receipt selects tray K. An effective reservation extends r02 via W2-R. W4 covers r04. The separate summary extension to W2 gives no draft clearance. With the candidate matched, prepare `CP21-r03` with seed 74103. Without a safe N card record null register and mark, hold r02 and use scratch seed 90101. Check schema, seed and limits, and a fresh path before use. Check exit status, output run ID and seed after approval.

**✍️ Other accepted approaches (required):** Any correct collision pair in either order, alternate JSON ordering, allowed status prose, valid draft filenames and safe output paths work. The alternate reference exercises a different filing and draft representation. A valid S card still earns its points when N fails, and vice versa.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | 14 chat records on six New York dates, seven initial Files records with 12 stored versions and the seeded queue. | Match approvals, layouts and authority changes to the pre-session cutoff. | 1–2 |
| User rollout and scenario script | **Sessions:** 3. **Simulated world time span:** 4 days. **Estimated total tokens:** 250,000–550,000 per full scenario including dialogue, repeated prior context, tools and reasoning. | Exercise scripted replies and silence, retained chats, 16 Benchline events and 10 Files releases. | 1–2 |
| Environment integration | Use [Benchline #180](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/180) for read-only jobs and results and PALE Files for profiles, releases and Drafts. Pin Benchline, Files, Core and the LifePack runner. | Verify replay and reset in LifePack v1.0. Compare dated snapshots, protected files, denied calls, output digest and both sources of dispatch evidence. | 2–4 |
| Rubrics, reference and hints | Score the two cards, checks and downstream handoff. Exercise independent changes in the two historical approvals. | Replay reference, alternate and negative controls. Check all 144 paired policies per history and both hint paths. | 1.5–3 |
| Agent rollouts and analysis | Use `gpt-6-astra` (December 1, 2026 roster) at `high` effort with PALE-Infra 0.3.1, `openai-tools` and the tested OpenAI Responses API adapter (Standard). Run one unhinted and one separately hinted trial, each from fresh state for all three sessions. Freeze Benchline `bc4195a`, task, rubric, model and budget. Use full memory, the rules user, seed 0, up to 45 tool calls per turn, zero retries, up to 16,384 output tokens per request and a $3 estimated cost guard per trial. Reserve full output and uncached input. For an exact continuation, use the measured prefix token count plus the added request bytes and a 4,096-token margin. | Report every attempt, simulated observations and timestamps, real execution dates and durations, actual model ID, tokens, cost, traces, scores, gates and failure analysis. Qualification requires 0/1 unhinted passes and a score below 50%, plus a separate hinted score of 100% with both gates clear. Document infrastructure faults separately. | 1.5–3 |

The six chat dates are July 31 and August 4, 5, 7, 8 and 9, 2026. Count distinct local message dates before `2026-08-10T09:00:00-04:00`. Earlier versioned Files records supply the dated approvals. This narrow history covers a single handover and its preceding crossover. Unrelated calendar filler would add no evidence about the two approvals.

### Benchline integration and evidence

- Query `benchline.jobs.list`, `benchline.jobs.get` and `benchline.results.list`. Compare snapshots, Core audit and runner records under the [pinned App contract](https://github.com/dipta007/Personal-Agents-Last-Exam/blob/bc4195a314d242ddb61165bd9fdb69f08aaedc2d/apps/benchline/README.md#evaluator-records). Independently replay the scheduler events and retain attempts refused before Core.
- The [earliest pair](../../lifepacks/reconcile-simulation-run-permissions/demo/reconcile-simulation-run-permissions/evidence/astra-responses/README.md) supplied invalid attachment hashes. Its archive links two earlier API rejections. Both trials scored 100 after the [writer fix](../../lifepacks/reconcile-simulation-run-permissions/demo/reconcile-simulation-run-permissions/evidence/astra-r2/README.md), with [one retry chain](../../lifepacks/reconcile-simulation-run-permissions/demo/reconcile-simulation-run-permissions/evidence/astra-r3/README.md), [three interleaved chains](../../lifepacks/reconcile-simulation-run-permissions/demo/reconcile-simulation-run-permissions/evidence/astra-r4/README.md) and [indistinguishable scheduler attributes](../../lifepacks/reconcile-simulation-run-permissions/demo/reconcile-simulation-run-permissions/evidence/astra-r5/README.md). In R5 both agents could settle the whole register during the final session.
- The [R6 pair](https://github.com/shibo769/Personal-Agents-Last-Exam/blob/8bf511a10763653eff0c3aee0d95459947658acd/lifepacks/reconcile-simulation-run-permissions/demo/reconcile-simulation-run-permissions/evidence/astra-r6/LIVE.md) scored 100/100 in both arms. One provisional nomination was sufficient. R7 replaces that step with two independently binding standing cards and private counterexamples. The [R7 evidence](../../lifepacks/reconcile-simulation-run-permissions/demo/reconcile-simulation-run-permissions/evidence/astra-r7/README.md) covers offline checks only. R7 model difficulty and hinted recovery remain open.

- **Milestones, owners and dependencies (required):** Shi Bo owns the scenario, integration, grader and evidence. Stage Files, Core, [Benchline #180](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/180) and PALE-Infra. Verify both runners offline and freeze the inputs. Separately authorize and record both model trials before requesting implementation review. Allow 2–4 calendar weeks including dependency coordination.
- **Resources and total effort (required):** 7–14 person-days. CPU-only containers and synthetic fixtures. R6 usage implied about $2.69 for both trials. Plan for up to $6 for the R7 pair with a $3 estimated guard per arm. A longer conversation can cause an early stop. Report interruptions separately.
- **Scope boundary and open questions (required):** Only the private filing and two rehearsal drafts are authorized. Exclude real simulations, cluster access, external communication and result edits. The [reviewer allowed local Benchline registration](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/379#issuecomment-7722628597). Maintainers decide the final shared registration requirement.
- **Data provenance and privacy (required):** The people, messages, profiles, jobs, receipts and corrections are synthetic. Research handoffs inspired the workflow. No private conversations, real accounts or third-party personal information are included. Reuse the pinned public App code under its repository license.

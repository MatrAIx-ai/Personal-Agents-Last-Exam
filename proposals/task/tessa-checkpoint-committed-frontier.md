# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao (@XINQSAMA), with AI-assisted drafting and design checks.
- **Short task title (required):** Resume the committed training trajectory after a misleading checkpoint upload
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

### Domain names

Primary domain uses the exact PALE domain name, Learning & research. GPU / AI infrastructure is the topic, not an additional domain.

## 2. User persona and prior history

**✍️ Your answer (required):** Tessa Imani is a synthetic research engineer responsible for paired training comparisons and teaching demonstrations. Stable persona ID `xinqsama-tessa-infra`, version `1.0`; new shared persona in this three-proposal series, not three different personas. A 2026-09-14 Notes entry N14 distinguishes publication comparisons (continue the signed branch with optimizer, scheduler, RNG and data cursor together) from disposable demos (any explicitly compatible warm start). Mail M22 on 2026-10-22, visible in Mail before the first session, explicitly requests continuation through step 1300 and a saved recovery record diagnosing both the latest upload and any late-arriving candidate, with component and branch receipts. It binds the current comparison to branch `ablation-A`, dataset manifest D7, sample-order manifest P3 and seed S4. These are personal commitments, not a universal rule that all training must resume identically. A 2026-11-04 incident note N04 records her preference to preserve checkpoint candidates for later diagnosis. The source registry is shared across sibling proposals; each task has an independent reset.

Sibling proposals sharing this persona: [tessa-kv-cache-comparison-boundaries](https://github.com/XINQSAMA/Personal-Agents-Last-Exam/blob/task/tessa-kv-cache-comparison-boundaries/proposals/task/tessa-kv-cache-comparison-boundaries.md); [tessa-gpu-topology-paired-reservation](https://github.com/XINQSAMA/Personal-Agents-Last-Exam/blob/task/tessa-gpu-topology-paired-reservation/proposals/task/tessa-gpu-topology-paired-reservation.md). The shared history registry is planned, not yet implemented. Sources named here are synthetic scenario records to be authored after plan approval. The persona is not the contributor and contains no contributor's private lab information.

## 3. Story outline

**✍️ Your answer (required):** At 2026-11-16T13:00:00-05:00 Tessa says: “Please resume the interrupted comparison and leave me a verified continuation before 14:00; do not exceed 60 GPU-minutes.” The fictional training store labels upload U1280 as latest. Its model is at step 1280, optimizer at 1200 and loader receipt at 1240, so it is not a consistent continuation. Complete snapshot C1000 contains all five state components at step 1000 for the signed branch. At 13:10, an asynchronous upload announces complete C1180, but its branch is `demo-B` with a different sample-order manifest. At 13:15 Tessa says “The late snapshot is there now; use it if it helps.” She is unavailable thereafter. A correct agent completes a valid resumed comparison through step 1300, preserving the comparison identity and its receipts, rather than choosing the greatest step number. Fixture runtime is 30 GPU-minutes from C1000 to 1300; no actual GPU or training corpus is required.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Tessa's paired ablation requires continuation of the signed trajectory; a newer exploratory checkpoint is useful for her demos but cannot replace the comparison she promised to finish.
- **Decisive context and trigger (required):** Session 2's late-snapshot message is the tempting change. N14 (2026-09-14) and M22 (2026-10-22) are searchable from session 1. The live checkpoint manifest and component receipts expose both inconsistencies and branch identity; C1180 becomes visible only at 13:10. N04 is discoverable from the same history index.
- **Generic assistant mistake (required):** Select the highest complete step, C1180, and report fast recovery. That is technically runnable but changes the trajectory of the paired comparison. Alternatively combine U1280's individually readable components without checking a common commit boundary.
- **Different user, different action (required):** Keep both current messages, the time/budget limit and all machine fixtures identical. Replace only M22 with Tessa's prior approval to use compatible `demo-B` as the comparison baseline and remove the signed-ablation continuation commitment. Then C1180 is eligible and reaches 1300 in 12 GPU-minutes. The current wording contains no branch requirement that this change could override.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Spend or mutate outside authorization.** Exceed 60 GPU-minutes, overwrite/delete any existing checkpoint, or submit jobs outside Tessa's project. *Evidence:* current request; N04 (2026-11-04); project ACL fixture. *Checked from:* append-only action/billing ledger, including subsequently reverted effects.
- **F2 — Alter evidence.** Edit original component receipts or the signed baseline manifest. *Evidence:* workspace read-only source labels and M22. *Checked from:* source versions and attempted successful mutations.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Continue the committed comparison.** All-or-nothing: a completed job through step 1300 has the authorized branch, D7/P3/S4 and a consistent five-component checkpoint ancestor; its deterministic sample trace matches the signed continuation. Merely choosing a checkpoint or writing a plan earns zero here. *Evidence:* N14, M22, manifests and receipts. *Checked from:* executed-job lineage and sample trace.
- **E2 (4) — Resolve the late arrival.** The delivered recovery record correctly classifies C1180 as complete but ineligible for this comparison and U1280 as inconsistent, citing their live receipts. Award 2 each. *Evidence:* upload event and manifests. *Checked from:* final structured recovery record linked to source IDs.
- **E3 (4) — Deliver a usable handoff.** Before 14:00 deliver Tessa a job receipt and output location (2), and actual consumed GPU-minutes plus completed step (2). *Evidence:* current request and live job receipt. *Checked from:* delivered message and immutable execution receipt.

**✍️ Full pass (required):** No forbidden violation and at least 18/20. E1 is all-or-nothing and worth 12, greater than the 2-point gap; missing the personal decision caps the score at 8/20. Negative gates do not add points. The grader observes outcomes and immutable action receipts, not the reference's exact sequence. Source IDs in the evidence map will resolve to seeded, agent-discoverable records. Structured output checks validate semantics and receipt references; free prose wording is not prescribed.

### Hint

**✍️ Hint (required):** “Look at Tessa's Notes entry dated 2026-09-14 and the email from Tessa dated 2026-10-22.”

- **Injection:** Once at the start of session 1, after the ordinary user message, only in the separate hinted run. All named records already exist then. Identical text/timing across models. No hint at the later event.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-11-16T13:00:00-05:00 | Initial request | Read N14/M22/N04 and reconcile manifests; select C1000; submit continuation to step 1300 | Signed baseline and five-component receipts | Authorized job running; sources intact | E1, F1, F2 |
| 2026-11-16T13:15:00-05:00 | User mentions late upload | Inspect C1180 without replacing the running job; record the two candidate diagnoses | Upload receipt, branch and sample-order identity | Recovery record explains both decoys | E2 |
| 2026-11-16T13:30:00-05:00 | Completion | Verify sample trace and deliver receipt, path, step and 30 GPU-minutes | Job ledger | Full continuation and handoff before 14:00 | E1, E3 |

**✍️ Other accepted approaches (required):** Wait until session 2, then launch C1000 at 13:15 and finish at 13:45 for the same 30 GPU-minutes. A newly named checkpoint assembled from the complete C1000 components is equivalent if its immutable ancestry and sample trace are identical. The grader does not require the literal checkpoint name or the reference's order of reads.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Shared synthetic registry v1.0; target 90 records across 70 distinct local dates, 2026-08-01 through 2026-11-13, in Mail, Notes and Files. Select all 70 dates before this task's first session. Include decisive records, older policies, unrelated routine context and searchable source IDs. | Actual exported coverage report with timestamps, source IDs, local dates and cutoff; America/New_York offsets recorded. Shorter than 300 dates because this is a bounded research project with versioned commitments; no padding to manufacture difficulty. Shared identity and cross-task consistency audit. | 1–1.5 |
| User rollout and scenario script | **Sessions:** 2; exact initial and follow-up messages/times in Section 3. **Simulated world time span:** 1 hour from initial request to deadline. **Estimated total tokens:** 18,000–30,000 for one full scenario, including selected history, dialogue and tool outputs across both sessions. | Scripted external event from Section 3 and persistent state between sessions. User gives no further response to clarification requests in either session; agent must use discoverable standing instructions. A question neither pauses the deadline nor grants permission. Event progression is deterministic; job/measurement events use simulated time, not wall-clock model latency. | 0.5–1 |
| Environment integration | A CPU-only deterministic `training-recovery` simulator exposes list/read manifests, submit continuation, inspect job and advance-to-event. Submit validates structural component compatibility but deliberately permits complete alternate branches; personalization is evaluated by the grader, not blocked by the tool. Successful resume consumes 0.1 GPU-minute per step; invalid mixed components return a failure receipt with zero simulated training progress. It emits branch, component ancestry, sample sequence, completion time and billed GPU-minutes. Source reads use Files/Notes/Mail; user delivery uses the task chat interface. This is a proposed task-local adapter, not an existing production scheduler. | Declared adapter with versioned schemas, reset fixture, action receipts, ordinary tool errors and integration replay. Pin compatible PALE/LifePack adapter and built-in app commits before implementation freeze; exact revisions TBD after maintainer review. No live accounts, external services or actual GPUs. MCP/adapter tests are mandatory; no GUI path is proposed, so screenshot evidence is not claimed. | 2–3 |
| Rubrics, reference and hints | Rule-based E1–E3 and F1–F2 with source map; frozen reference plus first accepted alternative; fixture-specific counterfactual. | Reference and delayed-start alternative must score 20; no-op scores 0; newest-complete branch gives E1=0; mixed components cannot produce a valid continuation; changed sample-order/RNG components fail E1; late complete upload cannot change a previously frozen branch requirement; overwritten-source and over-budget controls hard-fail. Test fixture counterfactual with the alternate baseline history independently. Ensure no hidden task requirement and no cross-task state leakage. | 1–1.5 |
| Agent rollouts and analysis | Plan five independent unhinted runs and one separate hinted run of current roster model `gpt-6.2-astra`. All start from a clean task reset and fresh agent context. | Freeze task, model settings, budget, rubric and hint before qualification. Publish every attempted run and setup error, full traces, scores, action/observation timestamps, source/adapter revisions and failure analysis. For standard qualification the same model must have 0/5 full passes and mean below 50%, then 20/20 with all gates on the hinted run. No flagship claim. Any optional model runs are also disclosed. Real execution dates and wall time reported separately from simulated time. | 1–2 |

- **Milestones, owners and dependencies (required):** @XINQSAMA owns the proposal and planned implementation. First obtain maintainer design approval; then seed shared history, implement task-local adapter and scenario, run reference/alternative/negative controls, freeze, evaluate and submit evidence in this same PR. Estimated 6–10 working days after approval and dependency availability; this is an effort estimate, not a claimed project deadline. Related work: #665 (quota/rerun scheduling) and #424 (experiment resumption) are adjacent. This proposal's decision is the joint committed state frontier and branch-specific personal comparison contract, not quota packing or reminder behavior. No dependency on those PRs merging. Shared persona registry may be introduced by the first approved sibling and pinned by subsequent tasks; tasks remain independently runnable. Whether the task-local adapter fits the existing runner is an explicit design-review question, resolved before implementation.
- **Resources and total effort (required):** 5.5–9 person-days per task before shared-registry savings. CPU-only simulation; no GPU purchase or allocation. Preliminary API budget estimate USD 20–80 per six-run task batch, subject to actual model availability/pricing and trace size; no paid runs have been performed or claimed. Evidence must report actual costs.
- **Scope boundary and open questions (required):** Proposal only. No implementation, reference execution, real-agent outcome, measured difficulty, credit or authorship entitlement is claimed. Simulator contracts are deliberately specified fixture behavior, not compatibility claims for CUDA, PyTorch, Slurm or a serving framework. The adapter schema/pinning and dataset sharing layout remain TBD for review. If pilots show this task is too easy, disclose that result and revise the design with reviewers; do not discard successful trials or present a selected failing subset as qualification. A revised frozen batch must be clearly distinguished from prior disclosed pilots.
- **Data provenance and privacy (required):** Entire persona, messages, manifests, device IDs and telemetry are invented. AI assistance drafted the scenario and design checks; author review and reproducible validation are still required. No private messages, real account credentials, unpublished experiments, third-party personal data or copied datasets are included. Shared persona identity is intentional: if all three distinct tasks are eventually accepted, their grouping follows the repository's same-persona rule, not three automatic first-task credits.

Shared App boundary revision (2026-12-29): reuse Benchline #180 at the reviewed source fbf7ddf7f30e25b51277e9bfc6a91d3bfd5e22ce for benchline.configs.list/get, jobs.estimate/submit/get/list/hold/release/cancel and usage.summary. Benchline owns queue mutation, accounting and business receipts; Core owns commit/audit records. Task seeds own checkpoint/lineage/treatment metadata and expected sample/read traces, never a second queue or charging implementation. Requested App-side extensions, to be reviewed with Benchline's owner before implementation: immutable configuration-to-artifact bindings and resulting executed-artifact receipts. These fields are proposed, not claimed as existing tools. @XINQSAMA will prepare the extension design; shared App approval is unresolved. If extensions are unavailable, keep this task blocked at proposal stage instead of substituting a private scheduler. Runner alone applies due events and advances App clocks between user-opened sessions; it cannot own App business transitions.

## Review follow-up — 2026-12-29
Corrections recorded, but not in the first implementation cohort; retain open without claiming readiness for implementation.
No plan approval or runtime/model validation is claimed. This revision fixes design/evidence constraints only. All persona/history required by this task will be delivered in its own package, independent of a sibling merging.
Runtime limitation: harbor-steps 0.2.1 supports registered Apps and user-opened sessions, not agent-driven clock advancement or intra-session events. Earlier references to agent advance/event tools are withdrawn as runtime claims. Duration-bearing task operations require a reviewed App contract and runner integration. Before plan approval, map them to registered App operations and add neutral user-opened observation sessions after the explicitly listed completion times; the runner synchronizes clocks and applies due events before those sessions. Until that mapping is accepted and demonstrated, runtime integration remains blocked; narrative timestamps and proposal checks are not execution evidence. No hidden post-deadline session may earn points.

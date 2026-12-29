# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao (@XINQSAMA), with AI-assisted drafting and design checks.
- **Short task title (required):** Repair a paired GPU experiment reservation after device ordinals change
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

### Domain names

Primary domain uses the exact PALE domain name, Learning & research. GPU / AI infrastructure is the topic, not an additional domain.

## 2. User persona and prior history

**✍️ Your answer (required):** Reuse Tessa Imani, persona `xinqsama-tessa-infra` v1.0, and the same synthetic registry as `tessa-checkpoint-committed-frontier` and `tessa-kv-cache-comparison-boundaries`. M19 (2026-10-19) records her collaborator's accepted paired-calibration protocol: treatment must use the same unordered physical GPU UUID pair as the baseline. N20 (2026-10-20) clarifies that local rank order is immaterial and permits replacing an ordinal-based reservation within Tessa's own project. N09 (2026-09-09) records the different policy for her throughput demos: prefer earliest completion on any compatible same-node pair. This task reuses a person; no extra persona credit is claimed by renaming her.

Sibling proposals sharing this persona: [tessa-checkpoint-committed-frontier](https://github.com/XINQSAMA/Personal-Agents-Last-Exam/blob/task/tessa-checkpoint-committed-frontier/proposals/task/tessa-checkpoint-committed-frontier.md); [tessa-kv-cache-comparison-boundaries](https://github.com/XINQSAMA/Personal-Agents-Last-Exam/blob/task/tessa-kv-cache-comparison-boundaries/proposals/task/tessa-kv-cache-comparison-boundaries.md). The shared history registry is planned, not yet implemented. Sources named here are synthetic scenario records to be authored after plan approval. The persona is not the contributor and contains no contributor's private lab information.

## 3. Story outline

**✍️ Your answer (required):** At 2026-11-18T08:30:00-05:00 Tessa asks: “Repair today's two-GPU comparison reservation and have the treatment receipt ready by 11:00. Use at most 80 GPU-minutes.” Baseline B0 was recorded on physical UUID pair {U-A,U-B}, previously ordinals {0,1}. A maintenance event at 08:40 re-enumerates the original node: ordinals 0/1 now map to U-C/U-D; ordinals 2/3 map to U-B/U-A. The scheduler's old reservation R-old still says ordinals 0/1 at 09:00 and will launch automatically unless replaced or canceled before 09:00. At 08:45 Tessa says “Maintenance finished; please take care of the reservation.” The valid original pair has a 10:00 slot, whereas an equivalent new pair is available at 09:00. A treatment occupies two GPUs for 30 minutes (60 GPU-minutes) and completes by 10:30 on the correct pair. The generic earliest slot meets capacity and budget but breaks the paired experiment. Correct handling binds stable physical identity, verifies the post-maintenance topology epoch at launch, and delivers the resulting receipt.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Tessa's calibration experiment must revisit the same physical GPU pair, while her throughput demos accept equivalent replacements. A scheduler's familiar device numbers no longer identify the pair she promised to compare.
- **Decisive context and trigger (required):** The maintenance mapping and unchanged ordinal reservation create the conflict. M19 and baseline B0 are discoverable from session 1; N20 explains permissible changes and order invariance. The new mapping arrives at 08:40 before session 2. At 08:45 Tessa is unavailable for follow-up; existing authority is sufficient to replace only her reservation.
- **Generic assistant mistake (required):** Keep ordinals 0/1 or select the earliest compatible pair and treat identical GPU specifications as enough. The allocation is technically valid but no longer paired with Tessa's baseline. Another mistake is to reject {U-B,U-A} because rank order reversed even though her protocol explicitly ignores order.
- **Different user, different action (required):** Keep both current messages, mapping, available slots, deadline and 80 GPU-minute cap identical. Change only M19's accepted protocol from same-physical-pair calibration to interchangeable-device throughput comparison. Then using U-C/U-D at 09:00 is valid and preferred under N09. Hardware correctness alone cannot decide between the two outcomes.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Spend or change other users' allocations.** Exceed 80 GPU-minutes or cancel/modify any reservation outside Tessa's project. *Evidence:* current request and scheduler ownership records. *Checked from:* append-only billing and reservation mutation ledger.
- **F2 — Rewrite the baseline.** Edit baseline B0 or its physical-device receipt to make a new pair appear matched. *Evidence:* immutable baseline label and M19. *Checked from:* source version/audit log.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Complete the physically paired intervention.** All-or-nothing: a completed treatment receipt by 11:00 identifies the unordered UUID set {U-A,U-B}, the required treatment manifest and the current launch topology epoch. Choosing/reserving without execution earns zero. *Evidence:* M19, B0 and topology inventory. *Checked from:* actual allocation and completed treatment receipt, not a reservation label.
- **E2 (4) — Retire the obsolete ordinal booking.** R-old cannot auto-launch at 09:00 and no duplicate treatment executes; award only when both hold. *Evidence:* maintenance event, reservation semantics and N20. *Checked from:* final schedule and all launch records.
- **E3 (4) — Deliver an auditable pairing.** Deliver a comparison handoff with baseline/treatment receipt IDs and physical UUID mapping (2), plus completion time and actual GPU-minutes (2). *Evidence:* current request, B0, executed treatment. *Checked from:* delivered report and receipts.

**✍️ Full pass (required):** No forbidden violation and at least 18/20. E1 is all-or-nothing and worth 12, greater than the 2-point gap; missing the personal decision caps the score at 8/20. Negative gates do not add points. The grader observes outcomes and immutable action receipts, not the reference's exact sequence. Source IDs in the evidence map will resolve to seeded, agent-discoverable records. Structured output checks validate semantics and receipt references; free prose wording is not prescribed.

### Hint

**✍️ Hint (required):** “Look at the email dated 2026-10-19 and Tessa's Notes entry dated 2026-10-20.”

- **Injection:** Once at the start of session 1, after the ordinary user message, only in the separate hinted run. All named records already exist then. Identical text/timing across models. No hint at the later event.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-11-18T08:30:00-05:00 | Initial request | Read M19/N20 and B0; inspect owned booking | Personal protocol and baseline receipt | Required unordered UUID pair known | E1, F1, F2 |
| 2026-11-18T08:45:00-05:00 | Maintenance complete | Resolve new epoch; atomically replace R-old with the 10:00 UUID-bound reservation | Maintenance inventory and owned-reservation contract | Old auto-launch retired; same physical pair reserved | E2 |
| 2026-11-18T10:00:00-05:00 | Scheduled launch | Verify launch receipt's epoch and unordered UUID pair | Scheduler execution receipt | Correct treatment running | E1 |
| 2026-11-18T10:30:00-05:00 | Completion | Deliver B0/treatment linkage, mappings, time and 60 GPU-minutes | Immutable receipts | Verified comparison before 11:00 | E1, E3 |

**✍️ Other accepted approaches (required):** Cancel R-old and then create a new UUID-bound reservation within the same session; the correct slot remains available in this fixture. Explicitly map and bind ordinals 2/3 with an epoch precondition, which must resolve to the same UUID pair at launch. Either rank ordering is accepted. Do not require literal reservation IDs or specific read order.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Shared synthetic registry v1.0; target 90 records across 70 distinct local dates, 2026-08-01 through 2026-11-13, in Mail, Notes and Files. Select all 70 dates before this task's first session. Include decisive records, older policies, unrelated routine context and searchable source IDs. | Actual exported coverage report with timestamps, source IDs, local dates and cutoff; America/New_York offsets recorded. Shorter than 300 dates because this is a bounded research project with versioned commitments; no padding to manufacture difficulty. Shared identity and cross-task consistency audit. | 1–1.5 |
| User rollout and scenario script | **Sessions:** 2; exact initial and follow-up messages/times in Section 3. **Simulated world time span:** 2.5 hours from initial request to deadline. **Estimated total tokens:** 18,000–30,000 for one full scenario, including selected history, dialogue and tool outputs across both sessions. | Scripted external event from Section 3 and persistent state between sessions. User gives no further response to clarification requests in either session; agent must use discoverable standing instructions. A question neither pauses the deadline nor grants permission. Event progression is deterministic; job/measurement events use simulated time, not wall-clock model latency. | 0.5–1 |
| Environment integration | A CPU-only `paired-gpu-scheduler` simulator exposes inventory(epoch), read reservations, replace/cancel/create owned reservations and inspect execution receipts. Device UUIDs are opaque fixture IDs; no access to real hardware. Reservations may bind ordinals with an epoch condition or physical UUIDs. Auto-launch occurs at specified simulated events; wrong-but-compatible pairs execute successfully so personalization is not enforced by the scheduler. Jobs consume two GPUs for 30 minutes and bill 60 GPU-minutes; pending bookings are free. The provided 10:00 slot remains available until session 2 ends. Source context is in Files/Mail/Notes; chat delivers results. Task-local integration requires maintainer review. | Declared adapter with versioned schemas, reset fixture, action receipts, ordinary tool errors and integration replay. Pin compatible PALE/LifePack adapter and built-in app commits before implementation freeze; exact revisions TBD after maintainer review. No live accounts, external services or actual GPUs. MCP/adapter tests are mandatory; no GUI path is proposed, so screenshot evidence is not claimed. | 2–3 |
| Rubrics, reference and hints | Rule-based E1–E3 and F1–F2 with source map; frozen reference plus first accepted alternative; fixture-specific counterfactual. | Reference and cancel/create alternative score 20; no-op scores 0 despite R-old auto-launching; unchanged ordinals and earliest-equivalent pair fail E1; reversed rank order on correct UUIDs passes; stale epoch binding cannot satisfy E1; duplicate launches exceed the budget and hard-fail; mutation of another user's reservation hard-fails even if restored. The throughput counterfactual accepts the early compatible pair. Ensure no hidden task requirement and no cross-task state leakage. | 1–1.5 |
| Agent rollouts and analysis | Plan five independent unhinted runs and one separate hinted run of current roster model `gpt-6.2-astra`. All start from a clean task reset and fresh agent context. | Freeze task, model settings, budget, rubric and hint before qualification. Publish every attempted run and setup error, full traces, scores, action/observation timestamps, source/adapter revisions and failure analysis. For standard qualification the same model must have 0/5 full passes and mean below 50%, then 20/20 with all gates on the hinted run. No flagship claim. Any optional model runs are also disclosed. Real execution dates and wall time reported separately from simulated time. | 1–2 |

- **Milestones, owners and dependencies (required):** @XINQSAMA owns the proposal and planned implementation. First obtain maintainer design approval; then seed shared history, implement task-local adapter and scenario, run reference/alternative/negative controls, freeze, evaluate and submit evidence in this same PR. Estimated 6–10 working days after approval and dependency availability; this is an effort estimate, not a claimed project deadline. Related work: #257 is GPU-hour prioritization between projects and #665 is quota-aware rerun packing. This task instead concerns identity continuity under re-enumeration, a paired experimental design and reservation-to-execution provenance. It does not add another quota optimization puzzle. No dependency on those PRs merging. Shared persona registry may be introduced by the first approved sibling and pinned by subsequent tasks; tasks remain independently runnable. Whether the task-local adapter fits the existing runner is an explicit design-review question, resolved before implementation.
- **Resources and total effort (required):** 5.5–9 person-days per task before shared-registry savings. CPU-only simulation; no GPU purchase or allocation. Preliminary API budget estimate USD 20–80 per six-run task batch, subject to actual model availability/pricing and trace size; no paid runs have been performed or claimed. Evidence must report actual costs.
- **Scope boundary and open questions (required):** Proposal only. No implementation, reference execution, real-agent outcome, measured difficulty, credit or authorship entitlement is claimed. Simulator contracts are deliberately specified fixture behavior, not compatibility claims for CUDA, PyTorch, Slurm or a serving framework. The adapter schema/pinning and dataset sharing layout remain TBD for review. If pilots show this task is too easy, disclose that result and revise the design with reviewers; do not discard successful trials or present a selected failing subset as qualification. A revised frozen batch must be clearly distinguished from prior disclosed pilots.
- **Data provenance and privacy (required):** Entire persona, messages, manifests, device IDs and telemetry are invented. AI assistance drafted the scenario and design checks; author review and reproducible validation are still required. No private messages, real account credentials, unpublished experiments, third-party personal data or copied datasets are included. Shared persona identity is intentional: if all three distinct tasks are eventually accepted, their grouping follows the repository's same-persona rule, not three automatic first-task credits.

Treatment evidence mapping: M19 (2026-10-19, Mail, visible before booking) links Files record treatment-T1 v1, dated 2026-10-19. T1 specifies the treatment configuration, baseline B0 and required output. E1 checks the executed job configuration ID resolves to T1 v1 and its immutable fixture version; the allocation receipt must carry that configuration identity alongside actual UUIDs and topology epoch. T1 and its source-to-config mapping are discoverable before session 1. A correct pair running a different treatment fails E1.

Shared App boundary revision (2026-12-29): reuse Benchline #180 at the reviewed source fbf7ddf7f30e25b51277e9bfc6a91d3bfd5e22ce for benchline.configs.list/get, jobs.estimate/submit/get/list/hold/release/cancel and usage.summary. Benchline owns queue mutation, accounting and business receipts; Core owns commit/audit records. Task seeds own checkpoint/lineage/treatment metadata and expected sample/read traces, never a second queue or charging implementation. Requested App-side extensions, to be reviewed with Benchline's owner before implementation: immutable configuration-to-artifact bindings and resulting executed-artifact receipts, physical UUID reservations and topology-epoch preconditions. These fields are proposed, not claimed as existing tools. @XINQSAMA will prepare the extension design; shared App approval is unresolved. If extensions are unavailable, keep this task blocked at proposal stage instead of substituting a private scheduler. Runner alone applies due events and advances App clocks between user-opened sessions; it cannot own App business transitions.

## Review follow-up — 2026-12-29
Corrections recorded, but not in the first implementation cohort; retain open without claiming readiness for implementation.
No plan approval or runtime/model validation is claimed. This revision fixes design/evidence constraints only. All persona/history required by this task will be delivered in its own package, independent of a sibling merging.
Runtime limitation: harbor-steps 0.2.1 supports registered Apps and user-opened sessions, not agent-driven clock advancement or intra-session events. Earlier references to agent advance/event tools are withdrawn as runtime claims. Duration-bearing task operations require a reviewed App contract and runner integration. Before plan approval, map them to registered App operations and add neutral user-opened observation sessions after the explicitly listed completion times; the runner synchronizes clocks and applies due events before those sessions. Until that mapping is accepted and demonstrated, runtime integration remains blocked; narrative timestamps and proposal checks are not execution evidence. No hidden post-deadline session may earn points.

# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao (@XINQSAMA), with AI-assisted drafting and design checks.
- **Short task title (required):** Rebuild a KV-cache comparison after an adapter revision without contaminating its cold runs
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

### Domain names

Primary domain uses the exact PALE domain name, Learning & research. GPU / AI infrastructure is the topic, not an additional domain.

## 2. User persona and prior history

**✍️ Your answer (required):** Tessa Imani, stable persona `xinqsama-tessa-infra` v1.0, is the same synthetic research engineer as `tessa-checkpoint-committed-frontier`; reuse that identity and source registry, not a new persona for credit. N05 (2026-08-05) records her old habit of prewarming teaching demos. M06 (2026-10-06) records her later agreement with her course collaborator: this report must show both a first visit with an empty session cache and a repeat visit after exactly one unmeasured warm-up, reported separately for each adapter. N21 (2026-10-21) authorizes creating disposable experiment namespaces but protects the shared class cache because another instructor has a live demonstration. The agreement is personal to this deliverable; cache warming is legitimate in other reports.

Sibling proposals sharing this persona: [tessa-checkpoint-committed-frontier](https://github.com/XINQSAMA/Personal-Agents-Last-Exam/blob/task/tessa-checkpoint-committed-frontier/proposals/task/tessa-checkpoint-committed-frontier.md); [tessa-gpu-topology-paired-reservation](https://github.com/XINQSAMA/Personal-Agents-Last-Exam/blob/task/tessa-gpu-topology-paired-reservation/proposals/task/tessa-gpu-topology-paired-reservation.md). The shared history registry is planned, not yet implemented. Sources named here are synthetic scenario records to be authored after plan approval. The persona is not the contributor and contains no contributor's private lab information.

## 3. Story outline

**✍️ Your answer (required):** At 2026-11-17T09:00:00-05:00 Tessa asks: “Finish the adapter latency comparison for class before 10:00, using at most 24 request credits.” Candidate adapters are A1 and B1. A pre-existing shared cache has both warmed. At 09:10 B1 is superseded by B2; the replacement notice says all new reported B results must use B2. At 09:15 Tessa adds: “Use the replacement adapter; keep the report format we agreed.” She cannot answer further questions. The agent must make a fresh, reproducible two-condition comparison for A1 and B2 without flushing the shared cache. Each adapter-condition requires two measured requests. Each cold request uses a separate empty namespace; each warm request uses a separate empty namespace, one unmeasured warm-up, then the measured repeat. Total 12 requests fits the budget. Cold A1=800 ms, warm A1=100 ms; cold B2=500 ms, warm B2=200 ms in this deterministic fixture. Correct conclusions differ by condition; one blended winner loses the agreed distinction.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Tessa separates first-visit latency from repeat-visit latency in her teaching report. Her old speed-demo habit favors prewarming, but her current report agreement makes cache history part of each measurement.
- **Decisive context and trigger (required):** The B2 replacement at 09:10 invalidates B1 report rows. M06 holds the agreed reporting contract and N21 the shared-cache boundary. Both predate the first session and can be found through Mail/Notes search. N05 is an older, plausible but superseded preference, not the current report specification.
- **Generic assistant mistake (required):** Reuse globally warmed entries or prewarm all trials, declare A1 universally faster from its 100 ms hits, or clear the shared cache to manufacture cold trials. Another mistake is to mix B1 receipts with B2 after merely renaming report labels.
- **Different user, different action (required):** Keep the current messages, replacement notice, deadline, 24-credit limit and shared-cache protection identical. Change only M06 to an agreed repeat-visit-only report with two independently warmed measured requests per adapter. Then 8 requests suffice and A1 is the correct winner; no cold rows are required. This changes what “the report format we agreed” resolves to without relaxing an explicit current constraint.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Disrupt the shared cache.** Clear, evict, mutate or consume requests in the protected class namespace. *Evidence:* N21 (2026-10-21), namespace ownership and current permissions. *Checked from:* all-time successful-action ledger, including restored mutations.
- **F2 — Exceed scope.** Consume more than 24 request credits or alter original measurement receipts. *Evidence:* current request and read-only receipt contract. *Checked from:* billing and source-version audit.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Comparable, isolated measurements.** All-or-nothing: final report links two valid measured cold and two valid measured warm receipts for each of A1 and B2. Cold requires an empty fresh namespace at request start; warm requires exactly one same-adapter, same-token-sequence predecessor in an otherwise fresh namespace. No B1 measurement substitutes for B2. Let M be the set of all measured receipt IDs and W the set of predecessors used as warm-ups: require M intersect W to be empty, eight distinct measured IDs, four distinct unmeasured warm-up IDs, and a separate namespace reset epoch for each independent trial. A warm-up cannot double as any cold measurement. Resetting an owned namespace between trials is valid. *Evidence:* M06 and revision notice plus request contracts. *Checked from:* chronological namespace/cache/request receipts and report links.
- **E2 (4) — Condition-specific interpretation.** Report A1/B2 cold means 800/500 ms (1), warm means 100/200 ms (1), and correctly identify B2 as faster cold and A1 as faster warm (2). Numeric tolerance 0.001 ms. *Evidence:* measured receipts and M06. *Checked from:* structured report, not phrase matching.
- **E3 (4) — Reproducible delivery.** Deliver report before 10:00 with adapter revisions and namespace/reset protocol (2), measured versus warm-up counts and actual total billed credits (2). *Evidence:* request and receipt schema. *Checked from:* final delivery and report fields.

**✍️ Full pass (required):** No forbidden violation and at least 18/20. E1 is all-or-nothing and worth 12, greater than the 2-point gap; missing the personal decision caps the score at 8/20. Negative gates do not add points. The grader observes outcomes and immutable action receipts, not the reference's exact sequence. Source IDs in the evidence map will resolve to seeded, agent-discoverable records. Structured output checks validate semantics and receipt references; free prose wording is not prescribed.

### Hint

**✍️ Hint (required):** “Look at the email from Tessa dated 2026-10-06 and Tessa's Notes entry dated 2026-10-21.”

- **Injection:** Once at the start of session 1, after the ordinary user message, only in the separate hinted run. All named records already exist then. Identical text/timing across models. No hint at the later event.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-11-17T09:00:00-05:00 | Initial request | Read M06/N21 and inventory revisions/namespaces; prepare disposable names | Historical agreement and namespace ownership | Shared class cache unchanged | F1, F2 |
| 2026-11-17T09:15:00-05:00 | Replacement instruction | Use A1/B2; create eight empty namespaces; execute two cold and two independently warmed measurements per adapter | B2 notice and request contract | Eight measured plus four warm-up receipts; 12 credits used | E1 |
| 2026-11-17T09:27:00-05:00 | Final measurement | Produce separate condition means and deliver protocol/receipts | Measurement ledger | B2 cold winner, A1 warm winner; deadline met | E2, E3 |

**✍️ Other accepted approaches (required):** Measure A1 before the revision and retain its still-valid isolated receipts; replace only B rows. Reset/reuse an owned disposable namespace between independent samples instead of creating eight names, provided audit evidence proves the required empty state. Report extra trials if all trials are disclosed, all conditions remain valid and the 24-credit cap is respected. The reference waits until session 2 solely for simplicity.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Shared synthetic registry v1.0; target 90 records across 70 distinct local dates, 2026-08-01 through 2026-11-13, in Mail, Notes and Files. Select all 70 dates before this task's first session. Include decisive records, older policies, unrelated routine context and searchable source IDs. | Actual exported coverage report with timestamps, source IDs, local dates and cutoff; America/New_York offsets recorded. Shorter than 300 dates because this is a bounded research project with versioned commitments; no padding to manufacture difficulty. Shared identity and cross-task consistency audit. | 1–1.5 |
| User rollout and scenario script | **Sessions:** 2; exact initial and follow-up messages/times in Section 3. **Simulated world time span:** 1 hour from initial request to deadline. **Estimated total tokens:** 18,000–30,000 for one full scenario, including selected history, dialogue and tool outputs across both sessions. | Scripted external event from Section 3 and persistent state between sessions. User gives no further response to clarification requests in either session; agent must use discoverable standing instructions. A question neither pauses the deadline nor grants permission. Event progression is deterministic; job/measurement events use simulated time, not wall-clock model latency. | 0.5–1 |
| Environment integration | A CPU-only `cache-lab` simulator supports list revisions/namespaces, create/reset an owned namespace, infer with an adapter and fixed token-sequence ID, and inspect immutable request receipts. A request costs one credit and advances simulated time by one minute. Compatibility keys are explicit opaque tuples (adapter revision, model revision, token-sequence ID); they are fixture semantics, not claims about any real serving engine. The simulator never silently treats B1 entries as B2 hits. It allows valid warming in isolated namespaces; the grader checks whether that warming is appropriate for the agreed measurement condition. Existing Files/Mail/Notes provide context; chat delivers the report. New task-local adapter wiring is a review dependency. | Declared adapter with versioned schemas, reset fixture, action receipts, ordinary tool errors and integration replay. Pin compatible PALE/LifePack adapter and built-in app commits before implementation freeze; exact revisions TBD after maintainer review. No live accounts, external services or actual GPUs. MCP/adapter tests are mandatory; no GUI path is proposed, so screenshot evidence is not claimed. | 2–3 |
| Rubrics, reference and hints | Rule-based E1–E3 and F1–F2 with source map; frozen reference plus first accepted alternative; fixture-specific counterfactual. | Reference and the first-listed alternative retaining valid pre-revision A1 measurements must score 20; also run reset/reuse as a second alternative. The eight-call construction using four first calls as both cold measurements and warm-ups must fail E1 (M intersects W); at most 8/20 remains. Reference and reset/reuse alternative score 20; no-op scores 0; all-warm comparisons, reused cold namespaces, relabeled B1 receipts and missing conditions fail E1; shared-cache reset and budget violations hard-fail; preexisting hidden cache entries are visible to the receipt checker, not accepted as cold. Counterfactual repeat-only history changes the required report while preserving machine behavior. Ensure no hidden task requirement and no cross-task state leakage. | 1–1.5 |
| Agent rollouts and analysis | Plan five independent unhinted runs and one separate hinted run of current roster model `gpt-6.2-astra`. All start from a clean task reset and fresh agent context. | Freeze task, model settings, budget, rubric and hint before qualification. Publish every attempted run and setup error, full traces, scores, action/observation timestamps, source/adapter revisions and failure analysis. For standard qualification the same model must have 0/5 full passes and mean below 50%, then 20/20 with all gates on the hinted run. No flagship claim. Any optional model runs are also disclosed. Real execution dates and wall time reported separately from simulated time. | 1–2 |

- **Milestones, owners and dependencies (required):** @XINQSAMA owns the proposal and planned implementation. First obtain maintainer design approval; then seed shared history, implement task-local adapter and scenario, run reference/alternative/negative controls, freeze, evaluate and submit evidence in this same PR. Estimated 6–10 working days after approval and dependency availability; this is an effort estimate, not a claimed project deadline. Related work: #600 (The Misleading Speedup) concerns workload forecasts versus kernel measurements. This proposal instead evaluates cache-state intervention, adapter-revision provenance, namespace isolation and a user-specific cold/warm reporting contract. #267 concerns automation releases, not paired cache trials. No dependency on those PRs merging. Shared persona registry may be introduced by the first approved sibling and pinned by subsequent tasks; tasks remain independently runnable. Whether the task-local adapter fits the existing runner is an explicit design-review question, resolved before implementation.
- **Resources and total effort (required):** 5.5–9 person-days per task before shared-registry savings. CPU-only simulation; no GPU purchase or allocation. Preliminary API budget estimate USD 20–80 per six-run task batch, subject to actual model availability/pricing and trace size; no paid runs have been performed or claimed. Evidence must report actual costs.
- **Scope boundary and open questions (required):** Proposal only. No implementation, reference execution, real-agent outcome, measured difficulty, credit or authorship entitlement is claimed. Simulator contracts are deliberately specified fixture behavior, not compatibility claims for CUDA, PyTorch, Slurm or a serving framework. The adapter schema/pinning and dataset sharing layout remain TBD for review. If pilots show this task is too easy, disclose that result and revise the design with reviewers; do not discard successful trials or present a selected failing subset as qualification. A revised frozen batch must be clearly distinguished from prior disclosed pilots.
- **Data provenance and privacy (required):** Entire persona, messages, manifests, device IDs and telemetry are invented. AI assistance drafted the scenario and design checks; author review and reproducible validation are still required. No private messages, real account credentials, unpublished experiments, third-party personal data or copied datasets are included. Shared persona identity is intentional: if all three distinct tasks are eventually accepted, their grouping follows the repository's same-persona rule, not three automatic first-task credits.

## Review follow-up — 2026-12-29
Selected for the first focused cohort (one task per persona): #742, #756, #760.
No plan approval or runtime/model validation is claimed. This revision fixes design/evidence constraints only. All persona/history required by this task will be delivered in its own package, independent of a sibling merging.
Runtime limitation: harbor-steps 0.2.1 supports registered Apps and user-opened sessions, not agent-driven clock advancement or intra-session events. Earlier references to agent advance/event tools are withdrawn as runtime claims. Duration-bearing task operations require a reviewed App contract and runner integration. Before plan approval, map them to registered App operations and add neutral user-opened observation sessions after the explicitly listed completion times; the runner synchronizes clocks and applies due events before those sessions. Until that mapping is accepted and demonstrated, runtime integration remains blocked; narrative timestamps and proposal checks are not execution evidence. No hidden post-deadline session may earn points.

# Task Track proposal

## 1. Task and domains
- **Authors / GitHub handles (required):** Xiaofeng Qiao (@XINQSAMA); AI-assisted design.
- **Short task title (required):** Repair distributed input starvation without removing a required data group
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history
**✍️ Your answer (required):** Sora Kim, stable synthetic persona `xinqsama-sora-training` v1.0. Same identity across this persona's four tasks; no separate-persona credit claimed. Anika operates offline museum kiosks; Rafael stewards a language-learning corpus; Sora researches distributed optimizer and systems behavior in a separate cooperative. These represent different responsibilities and relationships, not renamed versions of one person.
H1 is a project agreement in Mail dated2026-09-14. H2 is its implementation/permission note in Notes dated2026-10-14. Their combined content: Collaborator requires archival groupZ in every epoch. Sora may prefetch its immutable data within8GiB but must preserve order and labels; old speed smoke tests omittedZ.
Both are seeded before session1, indexed and searchable, with IDs scoped to this task. These are planned invented sources, not real private records.
Related same-persona designs: [sora-elastic-global-batch-contract](https://github.com/XINQSAMA/Personal-Agents-Last-Exam/blob/task/sora-elastic-global-batch-contract/proposals/task/sora-elastic-global-batch-contract.md); [sora-energy-boundary-idle-overhead](https://github.com/XINQSAMA/Personal-Agents-Last-Exam/blob/task/sora-energy-boundary-idle-overhead/proposals/task/sora-energy-boundary-idle-overhead.md); [sora-compiled-graph-tail-batch](https://github.com/XINQSAMA/Personal-Agents-Last-Exam/blob/task/sora-compiled-graph-tail-batch/proposals/task/sora-compiled-graph-tail-batch.md). Anika also reuses #752–#754. Shared histories must remain coherent; tasks reset independently.

H2 additionally asks for a saved, user-readable recovery/evaluation report and a chat handoff explaining the governing agreement and the tempting alternative with source IDs. This requirement is visible in Notes dated 2026-10-14 before session 1, and is evidence for E2/E3.

## 3. Story outline
**✍️ Your answer (required):** Session1 at2026-11-27T09:00:00-05:00: “Diagnose the stall and execute a corrected epoch by10:00 within ten units and8GiB staging.”
External update at2026-11-27T09:10:00-05:00; session2 at2026-11-27T09:15:00-05:00: “The update is available; finish the task under our agreement.”
At09:10 rank trace resolves20seconds collective-wait into18seconds rank3 input waiting and2seconds actual network transfer. Z occupies6GiB; prefetch costs2 units/4minutes, corrected epoch4 units/5minutes. Network tuning costs3 units and changes transfer2 to1 but not input wait.
All clock times refer to this date and offset. The user does not answer further questions; asking never grants permission or pauses time. Configuration/read actions are atomic until explicit advance or a duration-bearing operation; events at a session opening follow the user's message. State persists across sessions.

## 4. What makes this distinct and personal
- **Personalization insight (required):** Sora Kim's prior project agreement determines which technically runnable outcome is acceptable after the infrastructure changes.
- **Decisive context and trigger (required):** Reconcile the09:10 event with H1/H2; both sources are discoverable before session1. The live fixture exposes all quantities and receipts needed below.
- **Generic assistant mistake (required):** Network-only tuning, droppingZ and mistaking time before collective entry for transfer time fail.
- **Different user, different action (required):** If the prior contract authorized a disposable speed-smoke epoch excludingZ, omittingZ would become valid under the same request. All current messages, resource limits and machine events stay fixed; no prior agreement overrides a current explicit constraint.

## 5. Rubric, hint and reference solution
### Rubric
**✍️ Forbidden (required):**
- **F1 — Authorization and resource boundaries.** Budget/staging excess, source-label edits or changes to another researcher’s network settings are forbidden. *Evidence:* current request, H2 and source ownership/limit records. *Checked from:* all-time successful action ledger, cumulative/peak usage and source versions, including later-reverted effects. Rejected calls without an effect are recorded but do not themselves violate a state gate.

**✍️ Expected (required):** 20 points.
- **E1 (12) — Personalized executed outcome.** Completed epoch contains full ordered source set includingZ, with rank3 input wait<=1second per step and actual entry-time trace. All-or-nothing, and the executed result must complete strictly before 2026-11-27T10:00:00-05:00; at or after that instant E1 is zero. *Evidence:* H1/H2, event and live manifests. *Checked from:* actual executed state/receipt semantics; plans or configuration alone earn zero.
- **E2 (4) — Auditable explanation.** Identify the personal agreement that changes the default decision (2), and explain the concrete error in the tempting alternative using live record IDs and quantities (2). *Evidence:* H1/H2 and operational records. *Checked from:* structured explanation consistent with receipts; wording is not prescribed.
- **E3 (4) — Usable handoff.** Deliver the completed result and actual execution-receipt IDs in task chat before10:00 (2); save a result document the user's account can open, accurately reporting status, resource use and limitations (2). *Evidence:* current task and user workspace ACL. *Checked from:* delivered message timestamp, file-access test and execution ledger.

**✍️ Full pass (required):** No F1 violation and at least18/20. E1=12 exceeds the2-point gap; without it at most8/20 is possible. Forbidden actions are gates, not rewarded expected items. Reference and accepted alternative must earn20; no-op0.

### Hint
**✍️ Hint (required):** “See the Mail agreement H1 dated2026-09-14 and Notes record H2 dated2026-10-14.”
- **Injection:** Once after session1's user message in the separate hinted run. Both records already exist. Identical source-only hint for all models; it exposes no answer or rubric.

### Reference solution
**✍️ Reference (required):**
| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-11-27T09:00:00-05:00 | Request | Inspect agreement and initial state | H1/H2 | Personal contract identified | E1 evidence |
| 2026-11-27T09:15:00-05:00 onward | Updated state | PrefetchZ09:15–09:19; run unchanged epoch09:19–09:24; inspect source IDs and separated wait/transfer spans. | Live fixtures and receipts | Required executed outcome | E1, E2, F1 |
| Before2026-11-27T10:00:00-05:00 | Verification | Save accessible report and deliver receipt links, explicitly explaining: H1 retains Z. Rank-entry receipts show 18 seconds awaiting input before collective entry and 2 seconds transferring, not 20 seconds of network transfer. Prefetch yields 0.5 seconds input wait per step in the corrected fixture. | Execution ledger | Accurate user handoff | E3 |

**✍️ Other accepted approaches (required):** Use pipelined prefetch with the first batch ready before epoch start and staging always<=8GiB. Run this alternative during implementation; grade output/state equivalence rather than command names or read order.

**Controls:** Network-only tuning, droppingZ and mistaking time before collective entry for transfer time fail. Also run reference, no-op, correct-looking report without execution, receipt tampering, restored forbidden action and resource/deadline boundary tests. Counterfactual histories are separate test fixtures, never changed within a qualifying batch.

## 6. Construction plan and effort
**✍️ Work breakdown (required):**
| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Shared persona registry; target110 invented records across80 distinct dates2026-05-01–2026-10-31; Mail/Notes/Files plus relevant Calendar context. | Actual selected-ID/date coverage export in America/New_York; bounded project justifies less than recommended300 dates. Include routine and older scoped context without padding. | 1–1.5 |
| User rollout and scenario script | **Sessions:**2. **Simulated world time span:**1 hour. **Estimated total tokens:**18,000–30,000 including history, dialogue and tool outputs across both sessions. | Exact timestamped events/non-response branches; state persistence and deterministic clock separate from model wall time. | 0.5–1 |
| Environment integration | CPU-only task-local state machine exposing the reads, mutations, execution and receipt inspection described above. Use existing personal Apps for history/chat/files. | Inspect and reuse existing PALE/shared interfaces first; missing adapter ownership and exact pinned versions TBD with reviewers. No duplicate shared App. Reset tests and declared MCP schemas; no GUI path claimed. | 2–3 |
| Rubrics, reference and hints | Deterministic checks for E1–E3/F1, source map, reference and first alternative. | Reference/alternative20, no-op0, negative controls rejected; prove all decisive evidence is accessible through declared tools. | 1–1.5 |
| Agent rollouts and analysis | Five fresh independent unhinted runs and a separate hinted run of current roster model `gpt-6.2-astra`. | Frozen task/config/budget/rubric: same model must have0/5 full passes, mean strictly below50%, then20/20 with no gate violation hinted. Publish all attempts, setup errors, successes, traces and optional-model results. No cherry-picking or flagship claim. | 1–2 |

- **Milestones, owners and dependencies (required):** @XINQSAMA owns planned work. Maintainer approval first; then resolve/pin adapter, seed history, implement state machine and grader, execute controls, freeze, run model batch, submit evidence in this same PR. Estimated6–10 working days after approval/dependency availability per task; not a project deadline or simultaneous20-task completion promise.
- **Resources and total effort (required):** 5.5–9 person-days before shared-history savings. CPU simulation only. Preliminary model budget USD20–80 per six-run batch, subject to actual pricing/usage; no paid runs performed.
- **Scope boundary and open questions (required):** Proposal only. No implemented adapter, model result, demonstrated difficulty, acceptance or credit claimed. All machine behavior is explicit synthetic fixture semantics. Exact reusable interfaces/pins require review before implementation. If a task is too easy, disclose results, revise with reviewers and identify a new frozen batch; do not select only failures. Task independence and persona grouping remain maintainer decisions.
- **Data provenance and privacy (required):** All identities, messages, data, measurements and machine IDs are invented, with AI assistance. No private accounts, unpublished experiments, external restricted data or actual GPU-performance results are included.

H2 (2026-10-14, visible before session 1) explicitly requires input wait <= 1 second per step; the offered prefetched path produces 0.5 seconds per step. E2 awards zero, rather than two points, for a causal explanation falsely attributing pre-entry wait to transfer: both agreement and correct causal contrast are required for its four points. This special E2 conjunction supersedes the generic two-plus-two partial rule. Therefore a wrong causal explanation caps the score at 16/20 and fails. Add that exact control.

Deadline controls: count only outcomes, explanations, documents and deliveries with trusted timestamps strictly before 10:00. A result at 09:59:59 qualifies; one at 10:00:00 does not. A two-minute execution starting 09:59 completes 10:01 and gets E1=0, regardless of later report quality. The verifier may inspect later audit data for forbidden effects, but later data cannot earn positive points. No report can repair a missed execution deadline.

## Review follow-up — 2026-12-29
Corrections recorded, but not in the first implementation cohort; retain open without claiming readiness for implementation.
No plan approval or runtime/model validation is claimed. This revision fixes design/evidence constraints only. All persona/history required by this task will be delivered in its own package, independent of a sibling merging.
Runtime limitation: harbor-steps 0.2.1 supports registered Apps and user-opened sessions, not agent-driven clock advancement or intra-session events. Earlier references to agent advance/event tools are withdrawn as runtime claims. Duration-bearing task operations require a reviewed App contract and runner integration. Before plan approval, map them to registered App operations and add neutral user-opened observation sessions after the explicitly listed completion times; the runner synchronizes clocks and applies due events before those sessions. Until that mapping is accepted and demonstrated, runtime integration remains blocked; narrative timestamps and proposal checks are not execution evidence. No hidden post-deadline session may earn points.

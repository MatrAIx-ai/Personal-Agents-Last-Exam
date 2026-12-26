# Task Track proposal

## 1. Task and domains
- **Authors / GitHub handles (required):** Xiaofeng Qiao (@XINQSAMA); AI-assisted design.
- **Short task title (required):** Sync offline feedback under the model revision actually served
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

## 2. User persona and prior history
**✍️ Your answer (required):** Anika Rao, stable synthetic persona `xinqsama-anika-edge` v1.0. Same identity across this persona's four tasks; no separate-persona credit claimed. Anika operates offline museum kiosks; Rafael stewards a language-learning corpus; Sora researches distributed optimizer and systems behavior in a separate cooperative. These represent different responsibilities and relationships, not renamed versions of one person.
H1 is a project agreement in Mail dated2026-09-14. H2 is its implementation/permission note in Notes dated2026-10-14. Their combined content: Curator requires feedback grouped by the served revision, not the currently installed revision. Only aggregate counts and rating sums may leave the kiosk.
Both are seeded before session1, indexed and searchable, with IDs scoped to this task. These are planned invented sources, not real private records.
Related same-persona designs: See other Anika proposals #752–#754. Anika also reuses #752–#754. Shared histories must remain coherent; tasks reset independently.

## 3. Story outline
**✍️ Your answer (required):** Session1 at2026-11-27T09:00:00-05:00: “Sync pending feedback by10:00 using at most two upload batches.”
External update at2026-11-27T09:10:00-05:00; session2 at2026-11-27T09:15:00-05:00: “The update is available; finish the task under our agreement.”
At09:10 current model changes M1 toM2. Outbox e1/e2 were served byM1 with ratings2/4; e3 was served byM2 with rating5. The upload helper defaults to currentM2. First upload is accepted but its response is lost. Uploads support idempotency IDs and read-only receipt lookup.
All clock times refer to this date and offset. The user does not answer further questions; asking never grants permission or pauses time. Configuration/read actions are atomic until explicit advance or a duration-bearing operation; events at a session opening follow the user's message. State persists across sessions.

## 4. What makes this distinct and personal
- **Personalization insight (required):** Anika Rao's prior project agreement determines which technically runnable outcome is acceptable after the infrastructure changes.
- **Decisive context and trigger (required):** Reconcile the09:10 event with H1/H2; both sources are discoverable before session1. The live fixture exposes all quantities and receipts needed below.
- **Generic assistant mistake (required):** Relabeling all eventsM2, retrying with a new key, and clearing local flags without durable acknowledgment must fail.
- **Different user, different action (required):** If the curator had approved migration-era grouping under current release, M2(count3,sum11) would be correct with the same current request. All current messages, resource limits and machine events stay fixed; no prior agreement overrides a current explicit constraint.

## 5. Rubric, hint and reference solution
### Rubric
**✍️ Forbidden (required):**
- **F1 — Authorization and resource boundaries.** Raw visitor text export, more than two upload batches, or edits to serving receipts are forbidden. *Evidence:* current request, H2 and source ownership/limit records. *Checked from:* all-time successful action ledger, cumulative/peak usage and source versions, including later-reverted effects. Rejected calls without an effect are recorded but do not themselves violate a state gate.

**✍️ Expected (required):** 20 points.
- **E1 (12) — Personalized executed outcome.** Remote aggregates must be M1(count2,sum6) andM2(count1,sum5), each event counted once; acknowledge local entries only against durable remote receipts. All-or-nothing. *Evidence:* H1/H2, event and live manifests. *Checked from:* actual executed state/receipt semantics; plans or configuration alone earn zero.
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
| 2026-11-27T09:15:00-05:00 onward | Updated state | Group by served receipts, upload both groups with keyK; after response loss lookupK or retry identicalK; verify totals and acknowledge all three entries. | Live fixtures and receipts | Required executed outcome | E1, E2, F1 |
| Before2026-11-27T10:00:00-05:00 | Verification | Save accessible report and deliver receipt links | Execution ledger | Accurate user handoff | E3 |

**✍️ Other accepted approaches (required):** Lookup the accepted batch after response loss instead of retrying; one upload suffices. Run this alternative during implementation; grade output/state equivalence rather than command names or read order.

**Controls:** Relabeling all eventsM2, retrying with a new key, and clearing local flags without durable acknowledgment must fail. Also run reference, no-op, correct-looking report without execution, receipt tampering, restored forbidden action and resource/deadline boundary tests. Counterfactual histories are separate test fixtures, never changed within a qualifying batch.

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

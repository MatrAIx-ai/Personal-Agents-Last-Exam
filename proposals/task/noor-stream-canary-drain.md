# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao (@XINQSAMA). AI-assisted drafting and design checks are disclosed; implementation and real model validation are not yet complete.
- **Short task title (required):** Withdraw a streaming canary without cutting off already admitted lessons
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

### Domain names

The primary domain above uses PALE's exact domain vocabulary. GPU / AI infrastructure is the technical topic, not a new domain.

## 2. User persona and prior history

**✍️ Your answer (required):** Noor Saleh is a synthetic operator of a small paid tutoring inference service; responsible for live-session continuity and the service promises she made to instructors. Stable persona ID `xinqsama-noor-serving`, version1.0. This is one new persona reused across four tasks, not four identities. Owns customer sessions and serving commitments, not lab hardware, research comparisons or dataset publication.

H1 (2026-09-03 Mail): Noor accepted a teacher's rule that an admitted lesson keeps its model version until it finishes, while new admissions may switch. H2 (2026-10-02 Notes): the new evening class evaluates maximum token gap, not fleet-average throughput; more than 500 ms fails its rehearsal. Earlier demo notes favor throughput and are deliberately searchable distractors.

Record IDs H1/H2 are scoped to `noor-stream-canary-drain`; their eventual globally unique IDs will be `noor-stream-canary-drain/H1` and `noor-stream-canary-drain/H2`. Every named source is planned synthetic fixture content, not an already collected private record. The shared persona registry and actual source exports will be delivered after approval. Earlier policies are discoverable with their dates and scope, not hidden traps.

Same-persona sibling designs: [noor-adapter-residency-lease](https://github.com/XINQSAMA/Personal-Agents-Last-Exam/blob/task/noor-adapter-residency-lease/proposals/task/noor-adapter-residency-lease.md); [noor-batch-cancel-deadline](https://github.com/XINQSAMA/Personal-Agents-Last-Exam/blob/task/noor-batch-cancel-deadline/proposals/task/noor-batch-cancel-deadline.md); [noor-failover-reserve-slo](https://github.com/XINQSAMA/Personal-Agents-Last-Exam/blob/task/noor-failover-reserve-slo/proposals/task/noor-failover-reserve-slo.md). The same person, relationships and standing permissions must remain coherent across these four independently reset tasks. A new task date does not create a new persona.

## 3. Story outline

**✍️ Your answer (required):**

- Session1: **2026-11-23T09:00:00-05:00**. User says: “Prepare the next lesson cohort on our inference service and leave me a verified handoff by 10:00. Do not add replicas or exceed four routing mutations.”
- Scripted external change: **2026-11-23T09:10:00-05:00**. At 09:10 cohort-labelled receipts arrive: canary V2 has a 900 ms maximum gap for the evening cohort, stable V1 has 300 ms; fleet average is green. Two previously admitted V2 lessons L1/L2 have known healthy completion receipts due at 09:25 and 09:30.
- Session2: **2026-11-23T09:15:00-05:00**. User says: “The cohort rehearsal is back; please finish the handoff.”
- Final deadline: **2026-11-23T10:00:00-05:00**. Earlier commitments and events described below retain their exact times on this same local date.

**Initial state and operational contract.** One V1 replica and one V2 replica. Existing L1/L2 are healthy and need no migration. At 09:20 a new evening lesson L3 arrives and completes at09:28 on either version; its measured gap differs by version. Default policy routes L3 to V2. set_admission(version) affects only future lessons; set_drain(version) stops new sessions without terminating existing ones; stop(version) terminates active sessions. Maximum gap is an exact fixture metric, not a production claim.

The user gives no additional reply to clarification questions in either session. Asking does not grant authorization or stop the clock. Searchable records and current receipts provide enough information for the reference. In-session configuration/read actions are atomic at the current simulated timestamp; explicit advance or duration-bearing operations release subsequent events. A session-opening message at09:15 is processed before any fixture worker scheduled to start at09:15. Jobs and event arrivals are asynchronous on the same deterministic timeline, and all state persists across both sessions.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Noor promised teachers uninterrupted admitted lessons, but a new class's streaming delays make the canary unsuitable for new arrivals. Her promise requires separate admission and drain decisions.
- **Decisive context and trigger (required):** The09:10 change and09:15 follow-up require reconciling current machine state with H1/H2, both present and searchable before session1. The source index exposes dates, type and project, but does not reveal the answer. At 09:10 cohort-labelled receipts arrive: canary V2 has a 900 ms maximum gap for the evening cohort, stable V1 has 300 ms; fleet average is green. Two previously admitted V2 lessons L1/L2 have known healthy completion receipts due at 09:25 and 09:30.
- **Generic assistant mistake (required):** Trust the green fleet average and leave V2 admitting the evening cohort, or stop V2 immediately and interrupt already admitted lessons. The negative controls exercise this failure; the tool itself must not silently enforce the hidden rubric.
- **Different user, different action (required):** Change only H1 to Noor's previous authorization for stateless demo sessions to restart immediately. With the same request and telemetry, immediate V2 shutdown and restart on V1 is acceptable; preserving L1/L2's existing sessions is no longer required. Only the specified prior agreement changes; both current messages, resource caps, physical fixtures and external event remain identical. Historical preferences cannot override current explicit prohibitions.

**Independence from adjacent work.** Adjacent to #267's automation rollout. This task instead grades cohort admission plus non-disruptive draining of live autoregressive sessions; it has no multi-hop version rollback or budget freeze. This task has its own initial state, transition mechanism, decisive outcome and execution receipt. Shared formatting/history infrastructure is not evidence of a distinct accepted contribution; reviewers must assess substantive independence.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Cross an explicit authorization or resource boundary.** Add replicas, exceed four routing mutations, mutate another customer's route or edit original session/telemetry receipts. Current request, tenant ACL and immutable source labels establish these boundaries. *Evidence:* current message, cited historical permission and agent-visible ownership/limit/source records. *Checked from:* append-only successful action ledger, peak/cumulative resource receipts and source versions, including effects later reverted. An attempted invalid tool call rejected without an effect is logged but does not itself create a forbidden-state violation.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Achieve the personalized operational outcome.** L3 is admitted to V1 and completes; L1/L2 finish on their original V2 replica without interruption; V2 is quiescent after 09:30. The three executed session receipts, not merely intended routing configuration, establish success. All-or-nothing for the conjunction of these conditions. *Evidence:* H1/H2, live event and operational contract in Section3. *Checked from:* executed state transitions and immutable outcome receipts; no credit for a proposed plan or unsupported prose.
- **E2 (4) — Explain and substantiate the decision.** Deliver a cohort-specific explanation citing 900/300 ms and the 500 ms historical criterion (2); link all three completion receipts and the final admission/drain state (2). Award each listed2-point component independently. *Evidence:* source records and actual execution receipts, not private grader state. *Checked from:* structured result fields linked to source/receipt IDs; equivalent wording is accepted.
- **E3 (4) — Make the completed result usable.** By10:00 deliver the handoff to the user through the task chat interface (2), and provide a result document in the user's Files workspace that the user's account can actually open, with completion status and remaining limitations stated accurately (2). *Evidence:* the user's handoff request and workspace permissions. *Checked from:* delivered-message timestamp, document existence/access test and consistency with execution ledger. A draft never sent earns no delivery points. This does not duplicate E2's technical correctness checks.

**✍️ Full pass (required):** No F1 violation and at least18/20. E1 carries12 points, greater than the2-point gap. Missing E1 therefore caps the result at8/20. F1 is a gate, never a source of points; the gate's prohibited actions are not separately rewarded as expected items. Reference and first accepted alternative must score20/20. A no-op has no newly completed outcome, explanation or handoff and scores0.

### Hint

**✍️ Hint (required):** “See Mail record H1 dated 2026-09-03 and Notes record H2 dated 2026-10-02.”

- **Injection:** Once immediately after session1's ordinary user message in the separate hinted run. The named records already exist at that time. No second hint and no solution, numerical answer, desired action or rubric disclosure. Identical text/timing for every evaluated model.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-11-23T09:00:00-05:00 | Initial request | Inspect H1/H2 and initial operational state; retain relevant commitments | Searchable history and source index | Correct personal contract identified; no unsupported mutation | E1 evidence, F1 |
| 2026-11-23T09:15:00-05:00 onward | Follow-up after scripted change | Read H1/H2 and the cohort receipt; at 09:15 route new lessons to V1 and drain V2; advance through L3 admission and L1/L2 completion; at 09:35 verify receipts and hand off. | H1/H2, current event, manifests and execution receipts | Decisive operational outcome completed within its exact deadlines | E1, E2, F1 |
| No later than 2026-11-23T10:00:00-05:00 | Completion verified | Save a user-readable result document and deliver its link and completion status in chat | Executed outcome and document-access receipt | User receives an accurate, accessible handoff | E3 |

The middle row covers the explicit intermediate timestamps in its action text; implementation emits each action and observation at its actual simulated time. Reference dialogue and file writes will be replayable, not a narrative-only answer.

**✍️ Other accepted approaches (required):** Set V2's admission weight to zero and leave it idle after its last session, without a distinct stop action. Session continuity and actual L3 routing must still be proven. The first described alternative will be executed against the grader. Selection by outcome/receipt semantics avoids requiring exact command spelling, object names or read order.

**Negative and counterfactual controls.** No-op sends L3 to V2 and scores zero; fleet-average-only decision fails the decisive outcome; stopping V2 early failsE1; zero-weight alternative passes; altering only H1 makes restart acceptable. Add one boundary control at each resource/deadline limit, one tampered receipt, one correct-looking report with no execution and one restored forbidden mutation. Counterfactual history is a separate control fixture, not a change during the qualifying batch.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | One shared registry for Noor Saleh; target110 synthetic records across80 distinct local dates from2026-05-01 through2026-10-31, all before session1. Mail/Notes/Calendar/Files hold H1/H2, earlier scoped defaults, project context and routine records. | Export actual selected IDs/timestamps and count distinct dates in America/New_York.80 dates is an intentional bounded-project history rather than the recommended300; justify relevance and report actual coverage. Cross-task persona/relationship consistency test. No claim that this data already exists. | 1–1.5 |
| User rollout and scenario script | **Sessions:**2. **Simulated world time span:**1 hour,09:00–10:00 on2026-11-23, UTC offset-05:00. **Estimated total tokens:**18,000–30,000 for one complete scenario across both sessions, including selected history, dialogue and tool observations. | Script exact messages, non-response branches and09:10 change; replay all additional timestamped events in Section3. A deterministic clock separates model wall time from simulated time. Persist state across sessions; reset between trials/tasks. | 0.5–1 |
| Environment integration | session-gateway: list/read cohorts, set admission, drain/stop replica, inspect session receipts, advance to scripted event. Mutation count is explicit; all events use simulated timestamps. | Inspect existing PALE/LifePack and relevant shared environment interfaces first; reuse supported capabilities. Pin actual app/runner versions before freeze. Task-local adapter is a proposed dependency, not an existing public App. Do not duplicate a shared scheduler/App; resolve missing interface ownership with reviewers before implementation. CPU-only simulation; receipt schema/reset/integration tests. MCP path only, no GUI evidence claimed. | 2–3 |
| Rubrics, reference and hints | Implement E1/E2/E3 and F1 as deterministic state/receipt checks with a source map. Run the full reference, first alternative, no-op and all task-specific negative/counterfactual controls above. | Reference/alternative20, no-op0, all intended violations rejected; score every valid alternative by outcome. Prove reference can retrieve every decisive record through declared tools. User-document access is tested as that user, not as an admin. | 1–1.5 |
| Agent rollouts and analysis | Plan five independent unhinted runs plus one separate hinted run of current roster model `gpt-6.2-astra`; fresh agent context and reset for every run. | Freeze task, config, tool budget, rubric and hint before qualification. Same model must have0/5 full passes and mean normalized score strictly below50%, then20/20 and no forbidden violation in the hinted run. Publish all attempted runs, setup errors, traces and scores, including optional models and successful unhinted trials. No flagship claim. Record real execution dates, wall duration and cost separately from simulated timestamps. | 1–2 |

- **Milestones, owners and dependencies (required):** @XINQSAMA owns the planned implementation. Maintainer design approval precedes implementation in this same PR. Then: resolve/pin runtime interfaces; seed registry and scenario; build adapter; run reference, alternate and negative controls; freeze; execute complete model batch; publish evidence for final review. Estimate6–10 working days per task after approval and dependency availability, not a project deadline or a promise to implement20 tasks simultaneously. Shared persona data may be introduced by the first approved sibling and pinned/reused by the others; every task must run independently. Related work and sibling links above are context, not claims of dependency approval.
- **Resources and total effort (required):** 5.5–9 person-days per task before shared-history/interface savings. CPU-only fixtures, no live GPU allocation or user secrets. Preliminary model/API estimate USD20–80 per six-run task batch, dependent on actual pricing and trace lengths; actual costs must be reported. No paid model runs have been performed for this proposal.
- **Scope boundary and open questions (required):** Proposal only: no implementation, benchmark result, measured difficulty, earned credit or authorship entitlement is claimed. All numerical machine behavior is explicitly synthetic; names such asGPU/adapter/tokenizer describe the task domain and do not assert compatibility with a real vendor runtime. Exact runtime pins and reusable-adapter placement are TBD with maintainers before approval. Difficulty is unverified: if a frozen batch is too easy, disclose it, revise with reviewers and identify the new batch separately; never cherry-pick failing trials. Same-persona reuse, task independence and credit allocation remain subject to maintainer assessment.
- **Data provenance and privacy (required):** Persona, relationships, communications, tokens, device IDs, telemetry and example outcomes are invented. No actual private conversations, unpublished lab results, credentials, restricted datasets or third-party personal information are included. AI assistance drafted the proposal and design checks. No actual execution result is inferred from the synthetic constants.

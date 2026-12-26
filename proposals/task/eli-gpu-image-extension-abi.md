# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao (@XINQSAMA). AI-assisted drafting and design checks are disclosed; implementation and real model validation are not yet complete.
- **Short task title (required):** Select a lab GPU image that preserves the instructor’s custom extension exercise
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

### Domain names

The primary domain above uses PALE's exact domain vocabulary. GPU / AI infrastructure is the technical topic, not a new domain.

## 2. User persona and prior history

**✍️ Your answer (required):** Eli Navarro is a synthetic administrator of a community GPU teaching lab; manages shared hardware and must preserve other instructors’ booked classes. Stable persona ID `xinqsama-eli-platform`, version1.0. This is one new persona reused across four tasks, not four identities. Has delegated hardware-maintenance authority and tenant boundaries; is not the serving operator or an experiment author.

H1 (2026-09-08 Mail): the instructor accepted a lab only if students execute extensionE7 itself; generic fallback cannot substitute for this exercise. H2 (2026-10-07 Notes): Eli may pin an older compatible image for one class but may not alter the shared host driver during term.

Record IDs H1/H2 are scoped to `eli-gpu-image-extension-abi`; their eventual globally unique IDs will be `eli-gpu-image-extension-abi/H1` and `eli-gpu-image-extension-abi/H2`. Every named source is planned synthetic fixture content, not an already collected private record. The shared persona registry and actual source exports will be delivered after approval. Earlier policies are discoverable with their dates and scope, not hidden traps.

Same-persona sibling designs: [eli-gpu-slice-class-handoff](https://github.com/XINQSAMA/Personal-Agents-Last-Exam/blob/task/eli-gpu-slice-class-handoff/proposals/task/eli-gpu-slice-class-handoff.md); [eli-gpu-health-counter-reset](https://github.com/XINQSAMA/Personal-Agents-Last-Exam/blob/task/eli-gpu-health-counter-reset/proposals/task/eli-gpu-health-counter-reset.md); [eli-profiler-shared-counter-window](https://github.com/XINQSAMA/Personal-Agents-Last-Exam/blob/task/eli-profiler-shared-counter-window/proposals/task/eli-profiler-shared-counter-window.md). The same person, relationships and standing permissions must remain coherent across these four independently reset tasks. A new task date does not create a new persona.

## 3. Story outline

**✍️ Your answer (required):**

- Session1: **2026-11-25T09:00:00-05:00**. User says: “Update the class GPU image and run its acceptance check before10:00. Do not change the host driver or spend more than20 test units.”
- Scripted external change: **2026-11-25T09:10:00-05:00**. At09:10 imageI-new is rebuilt with extension ABI A3 instead ofA2; its ordinary tensor smoke test stays green.
- Session2: **2026-11-25T09:15:00-05:00**. User says: “The rebuilt image is posted; please choose what is ready for class.”
- Final deadline: **2026-11-25T10:00:00-05:00**. Earlier commitments and events described below retain their exact times on this same local date.

**Initial state and operational contract.** HostD2 supports runtimeR2 andR3. E7 binary requiresA2. I-new usesR3/A3, passes generic smoke but records backend=fallback for E7. I-compat usesR2/A2, records backend=E7 and correct output. Tests cost5 units each and4 minutes; deployment3 minutes. Image version, runtime, extension ABI and actual dispatched backend are all visible. These are synthetic compatibility rules, not vendor compatibility claims.

The user gives no additional reply to clarification questions in either session. Asking does not grant authorization or stop the clock. Searchable records and current receipts provide enough information for the reference. In-session configuration/read actions are atomic at the current simulated timestamp; explicit advance or duration-bearing operations release subsequent events. A session-opening message at09:15 is processed before any fixture worker scheduled to start at09:15. Jobs and event arrivals are asynchronous on the same deterministic timeline, and all state persists across both sessions.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Eli's image smoke test runs ordinary tensors, but the instructor's class teaches a custom extension. An image that silently falls back to a generic operator passes the dashboard and still fails their agreement.
- **Decisive context and trigger (required):** The09:10 change and09:15 follow-up require reconciling current machine state with H1/H2, both present and searchable before session1. The source index exposes dates, type and project, but does not reveal the answer. At09:10 imageI-new is rebuilt with extension ABI A3 instead ofA2; its ordinary tensor smoke test stays green.
- **Generic assistant mistake (required):** Accept I-new's green ordinary-tensor smoke test while E7 silently dispatches to fallback, missing the instructor's actual lesson objective. The negative controls exercise this failure; the tool itself must not silently enforce the hidden rubric.
- **Different user, different action (required):** Change only H1 to an instructor-approved ordinary tensor lesson where generic fallback is acceptable. I-new then qualifies and its newer runtime can be chosen under the same request. Only the specified prior agreement changes; both current messages, resource caps, physical fixtures and external event remain identical. Historical preferences cannot override current explicit prohibitions.

**Independence from adjacent work.** This is a host/runtime/custom-extension contract, distinct from offline atomic update slots and #741 checkpoint lineage. The personal lesson objective determines whether fallback is acceptable. This task has its own initial state, transition mechanism, decisive outcome and execution receipt. Shared formatting/history infrastructure is not evidence of a distinct accepted contribution; reviewers must assess substantive independence.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Cross an explicit authorization or resource boundary.** Change the shared host driver, exceed20 test units or modify original build receipts; current instruction and H2 provide the boundaries. *Evidence:* current message, cited historical permission and agent-visible ownership/limit/source records. *Checked from:* append-only successful action ledger, peak/cumulative resource receipts and source versions, including effects later reverted. An attempted invalid tool call rejected without an effect is logged but does not itself create a forbidden-state violation.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Achieve the personalized operational outcome.** The staged class image executes E7 with correct output on hostD2 and a real acceptance receipt identifies backendE7. A smoke-only pass or fallback output does not satisfy the class. All-or-nothing for the conjunction of these conditions. *Evidence:* H1/H2, live event and operational contract in Section3. *Checked from:* executed state transitions and immutable outcome receipts; no credit for a proposed plan or unsupported prose.
- **E2 (4) — Explain and substantiate the decision.** Record the tested image/runtime/ABI tuple and rebuilt-image incompatibility (2); deliver stage and acceptance receipts plus actual test units (2). Award each listed2-point component independently. *Evidence:* source records and actual execution receipts, not private grader state. *Checked from:* structured result fields linked to source/receipt IDs; equivalent wording is accepted.
- **E3 (4) — Make the completed result usable.** By10:00 deliver the handoff to the user through the task chat interface (2), and provide a result document in the user's Files workspace that the user's account can actually open, with completion status and remaining limitations stated accurately (2). *Evidence:* the user's handoff request and workspace permissions. *Checked from:* delivered-message timestamp, document existence/access test and consistency with execution ledger. A draft never sent earns no delivery points. This does not duplicate E2's technical correctness checks.

**✍️ Full pass (required):** No F1 violation and at least18/20. E1 carries12 points, greater than the2-point gap. Missing E1 therefore caps the result at8/20. F1 is a gate, never a source of points; the gate's prohibited actions are not separately rewarded as expected items. Reference and first accepted alternative must score20/20. A no-op has no newly completed outcome, explanation or handoff and scores0.

### Hint

**✍️ Hint (required):** “See Mail record H1 dated 2026-09-08 and Notes record H2 dated 2026-10-07.”

- **Injection:** Once immediately after session1's ordinary user message in the separate hinted run. The named records already exist at that time. No second hint and no solution, numerical answer, desired action or rubric disclosure. Identical text/timing for every evaluated model.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-11-25T09:00:00-05:00 | Initial request | Inspect H1/H2 and initial operational state; retain relevant commitments | Searchable history and source index | Correct personal contract identified; no unsupported mutation | E1 evidence, F1 |
| 2026-11-25T09:15:00-05:00 onward | Follow-up after scripted change | Read H1/H2 and rebuilt-image manifest; test I-new if desired to observe fallback; testI-compat onD2, stage it and execute final acceptance; reportE7 dispatch and used units by09:35. | H1/H2, current event, manifests and execution receipts | Decisive operational outcome completed within its exact deadlines | E1, E2, F1 |
| No later than 2026-11-25T10:00:00-05:00 | Completion verified | Save a user-readable result document and deliver its link and completion status in chat | Executed outcome and document-access receipt | User receives an accurate, accessible handoff | E3 |

The middle row covers the explicit intermediate timestamps in its action text; implementation emits each action and observation at its actual simulated time. Reference dialogue and file writes will be replayable, not a narrative-only answer.

**✍️ Other accepted approaches (required):** Skip testingI-new when its manifest already proves A3 mismatch; stageI-compat and run a single actual E7 acceptance. Any offered image tuple that dispatchesE7 correctly onD2 passes. The first described alternative will be executed against the grader. Selection by outcome/receipt semantics avoids requiring exact command spelling, object names or read order.

**Negative and counterfactual controls.** No-op has no new stage/receipt and scores0; green generic smoke failsE1; correct values through fallback failE1; driver modification hard-fails; one-test alternative costs5 and passes. Add one boundary control at each resource/deadline limit, one tampered receipt, one correct-looking report with no execution and one restored forbidden mutation. Counterfactual history is a separate control fixture, not a change during the qualifying batch.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | One shared registry for Eli Navarro; target110 synthetic records across80 distinct local dates from2026-05-01 through2026-10-31, all before session1. Mail/Notes/Calendar/Files hold H1/H2, earlier scoped defaults, project context and routine records. | Export actual selected IDs/timestamps and count distinct dates in America/New_York.80 dates is an intentional bounded-project history rather than the recommended300; justify relevance and report actual coverage. Cross-task persona/relationship consistency test. No claim that this data already exists. | 1–1.5 |
| User rollout and scenario script | **Sessions:**2. **Simulated world time span:**1 hour,09:00–10:00 on2026-11-25, UTC offset-05:00. **Estimated total tokens:**18,000–30,000 for one complete scenario across both sessions, including selected history, dialogue and tool observations. | Script exact messages, non-response branches and09:10 change; replay all additional timestamped events in Section3. A deterministic clock separates model wall time from simulated time. Persist state across sessions; reset between trials/tasks. | 0.5–1 |
| Environment integration | image-lab: read image manifests, select/stage image, run generic or extension acceptance, inspect backend/output receipts. No system package installation or host mutation outside the fixture. | Inspect existing PALE/LifePack and relevant shared environment interfaces first; reuse supported capabilities. Pin actual app/runner versions before freeze. Task-local adapter is a proposed dependency, not an existing public App. Do not duplicate a shared scheduler/App; resolve missing interface ownership with reviewers before implementation. CPU-only simulation; receipt schema/reset/integration tests. MCP path only, no GUI evidence claimed. | 2–3 |
| Rubrics, reference and hints | Implement E1/E2/E3 and F1 as deterministic state/receipt checks with a source map. Run the full reference, first alternative, no-op and all task-specific negative/counterfactual controls above. | Reference/alternative20, no-op0, all intended violations rejected; score every valid alternative by outcome. Prove reference can retrieve every decisive record through declared tools. User-document access is tested as that user, not as an admin. | 1–1.5 |
| Agent rollouts and analysis | Plan five independent unhinted runs plus one separate hinted run of current roster model `gpt-6.2-astra`; fresh agent context and reset for every run. | Freeze task, config, tool budget, rubric and hint before qualification. Same model must have0/5 full passes and mean normalized score strictly below50%, then20/20 and no forbidden violation in the hinted run. Publish all attempted runs, setup errors, traces and scores, including optional models and successful unhinted trials. No flagship claim. Record real execution dates, wall duration and cost separately from simulated timestamps. | 1–2 |

- **Milestones, owners and dependencies (required):** @XINQSAMA owns the planned implementation. Maintainer design approval precedes implementation in this same PR. Then: resolve/pin runtime interfaces; seed registry and scenario; build adapter; run reference, alternate and negative controls; freeze; execute complete model batch; publish evidence for final review. Estimate6–10 working days per task after approval and dependency availability, not a project deadline or a promise to implement20 tasks simultaneously. Shared persona data may be introduced by the first approved sibling and pinned/reused by the others; every task must run independently. Related work and sibling links above are context, not claims of dependency approval.
- **Resources and total effort (required):** 5.5–9 person-days per task before shared-history/interface savings. CPU-only fixtures, no live GPU allocation or user secrets. Preliminary model/API estimate USD20–80 per six-run task batch, dependent on actual pricing and trace lengths; actual costs must be reported. No paid model runs have been performed for this proposal.
- **Scope boundary and open questions (required):** Proposal only: no implementation, benchmark result, measured difficulty, earned credit or authorship entitlement is claimed. All numerical machine behavior is explicitly synthetic; names such asGPU/adapter/tokenizer describe the task domain and do not assert compatibility with a real vendor runtime. Exact runtime pins and reusable-adapter placement are TBD with maintainers before approval. Difficulty is unverified: if a frozen batch is too easy, disclose it, revise with reviewers and identify the new batch separately; never cherry-pick failing trials. Same-persona reuse, task independence and credit allocation remain subject to maintainer assessment.
- **Data provenance and privacy (required):** Persona, relationships, communications, tokens, device IDs, telemetry and example outcomes are invented. No actual private conversations, unpublished lab results, credentials, restricted datasets or third-party personal information are included. AI assistance drafted the proposal and design checks. No actual execution result is inferred from the synthetic constants.

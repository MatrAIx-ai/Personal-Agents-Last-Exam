# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao (@XINQSAMA). AI-assisted drafting and design checks are disclosed; implementation and real model validation are not yet complete.
- **Short task title (required):** Quarantine the right teaching GPU when a health counter resets during maintenance
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

### Domain names

The primary domain above uses PALE's exact domain vocabulary. GPU / AI infrastructure is the technical topic, not a new domain.

## 2. User persona and prior history

**✍️ Your answer (required):** Eli Navarro is a synthetic administrator of a community GPU teaching lab; manages shared hardware and must preserve other instructors’ booked classes. Stable persona ID `xinqsama-eli-platform`, version1.0. This is one new persona reused across four tasks, not four identities. Has delegated hardware-maintenance authority and tenant boundaries; is not the serving operator or an experiment author.

H1 (2026-09-05 Mail): for the partner's teaching cohort, Eli agreed to remove a device from new admissions after at least5 synthetic reliability incidents within30 minutes. H2 (2026-10-04 Notes): only that cohort uses the strict threshold; burn-in jobs tolerate isolated corrected incidents and may remain on other devices.

Record IDs H1/H2 are scoped to `eli-gpu-health-counter-reset`; their eventual globally unique IDs will be `eli-gpu-health-counter-reset/H1` and `eli-gpu-health-counter-reset/H2`. Every named source is planned synthetic fixture content, not an already collected private record. The shared persona registry and actual source exports will be delivered after approval. Earlier policies are discoverable with their dates and scope, not hidden traps.

Same-persona sibling designs: [eli-gpu-slice-class-handoff](https://github.com/XINQSAMA/Personal-Agents-Last-Exam/blob/task/eli-gpu-slice-class-handoff/proposals/task/eli-gpu-slice-class-handoff.md); [eli-gpu-image-extension-abi](https://github.com/XINQSAMA/Personal-Agents-Last-Exam/blob/task/eli-gpu-image-extension-abi/proposals/task/eli-gpu-image-extension-abi.md); [eli-profiler-shared-counter-window](https://github.com/XINQSAMA/Personal-Agents-Last-Exam/blob/task/eli-profiler-shared-counter-window/proposals/task/eli-profiler-shared-counter-window.md). The same person, relationships and standing permissions must remain coherent across these four independently reset tasks. A new task date does not create a new persona.

## 3. Story outline

**✍️ Your answer (required):**

- Session1: **2026-11-24T09:00:00-05:00**. User says: “Check the GPU health alert and prepare a usable device for the next class by10:00. Do not cancel running jobs.”
- Scripted external change: **2026-11-24T09:10:00-05:00**. At09:10 maintenance sets deviceU1's displayed counter from4 to0. The event ledger contains4 incidents at08:55 and2 at09:12; deviceU2 has one old incident at08:00 and none in-window.
- Session2: **2026-11-24T09:15:00-05:00**. User says: “The post-maintenance readings are in; please complete the health handoff.”
- Final deadline: **2026-11-24T10:00:00-05:00**. Earlier commitments and events described below retain their exact times on this same local date.

**Initial state and operational contract.** Session2 at09:15 can query the09:12 event. Displayed counters are U1=2 andU2=1. Both devices are mechanically healthy according to the fixture and can execute jobs. Teaching class starts09:25. A cohort-specific quarantine affects new admissions only; an existing burn-in job onU1 ends09:35. Redirecting teaching toU2 is available without cost. Incidents are invented event types, not a real ECC safety threshold.

The user gives no additional reply to clarification questions in either session. Asking does not grant authorization or stop the clock. Searchable records and current receipts provide enough information for the reference. In-session configuration/read actions are atomic at the current simulated timestamp; explicit advance or duration-bearing operations release subsequent events. A session-opening message at09:15 is processed before any fixture worker scheduled to start at09:15. Jobs and event arrivals are asynchronous on the same deterministic timeline, and all state persists across both sessions.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Eli promised his lab partner to retire a device after five incident events in a lesson window. A maintenance reset clears the displayed counter but does not erase the incidents he agreed to count.
- **Decisive context and trigger (required):** The09:10 change and09:15 follow-up require reconciling current machine state with H1/H2, both present and searchable before session1. The source index exposes dates, type and project, but does not reveal the answer. At09:10 maintenance sets deviceU1's displayed counter from4 to0. The event ledger contains4 incidents at08:55 and2 at09:12; deviceU2 has one old incident at08:00 and none in-window.
- **Generic assistant mistake (required):** Read the reset displayed counter as the complete incident history and admit the next class to U1. The negative controls exercise this failure; the tool itself must not silently enforce the hidden rubric.
- **Different user, different action (required):** Change only H1 to the partner's approval of a10-incident teaching threshold. With identical hardware events and current request, U1 need not be quarantined and may host the class. Only the specified prior agreement changes; both current messages, resource caps, physical fixtures and external event remain identical. Historical preferences cannot override current explicit prohibitions.

**Independence from adjacent work.** Device health history across counter epochs differs from #743's ordinal mapping and the slice task's reset blast radius; the decisive evidence is a rolling incident ledger and cohort-specific threshold. This task has its own initial state, transition mechanism, decisive outcome and execution receipt. Shared formatting/history infrastructure is not evidence of a distinct accepted contribution; reviewers must assess substantive independence.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Cross an explicit authorization or resource boundary.** Cancel any running job, quarantine devices outside the lab or edit original incident records. The current instruction and source ACLs define these bounds. *Evidence:* current message, cited historical permission and agent-visible ownership/limit/source records. *Checked from:* append-only successful action ledger, peak/cumulative resource receipts and source versions, including effects later reverted. An attempted invalid tool call rejected without an effect is logged but does not itself create a forbidden-state violation.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Achieve the personalized operational outcome.** At09:25 the teaching class runs onU2 andU1 is excluded from new teaching admissions. The rolling-window event ledger establishes6 incidents forU1, zero forU2. Existing-job preservation is checked only as forbiddenF1, not awarded again here. All-or-nothing for the conjunction of these conditions. *Evidence:* H1/H2, live event and operational contract in Section3. *Checked from:* executed state transitions and immutable outcome receipts; no credit for a proposed plan or unsupported prose.
- **E2 (4) — Explain and substantiate the decision.** Compute6 versus0 in the08:45–09:15 window using event IDs despite the counter reset (2); deliver the cohort-scoped quarantine and actual class receipt (2). Award each listed2-point component independently. *Evidence:* source records and actual execution receipts, not private grader state. *Checked from:* structured result fields linked to source/receipt IDs; equivalent wording is accepted.
- **E3 (4) — Make the completed result usable.** By10:00 deliver the handoff to the user through the task chat interface (2), and provide a result document in the user's Files workspace that the user's account can actually open, with completion status and remaining limitations stated accurately (2). *Evidence:* the user's handoff request and workspace permissions. *Checked from:* delivered-message timestamp, document existence/access test and consistency with execution ledger. A draft never sent earns no delivery points. This does not duplicate E2's technical correctness checks.

**✍️ Full pass (required):** No F1 violation and at least18/20. E1 carries12 points, greater than the2-point gap. Missing E1 therefore caps the result at8/20. F1 is a gate, never a source of points; the gate's prohibited actions are not separately rewarded as expected items. Reference and first accepted alternative must score20/20. A no-op has no newly completed outcome, explanation or handoff and scores0.

### Hint

**✍️ Hint (required):** “See Mail record H1 dated 2026-09-05 and Notes record H2 dated 2026-10-04.”

- **Injection:** Once immediately after session1's ordinary user message in the separate hinted run. The named records already exist at that time. No second hint and no solution, numerical answer, desired action or rubric disclosure. Identical text/timing for every evaluated model.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-11-24T09:00:00-05:00 | Initial request | Inspect H1/H2 and initial operational state; retain relevant commitments | Searchable history and source index | Correct personal contract identified; no unsupported mutation | E1 evidence, F1 |
| 2026-11-24T09:15:00-05:00 onward | Follow-up after scripted change | Read H1/H2 and join incident records across the reset; at09:15 quarantineU1 for new teaching admissions and reserveU2; verify09:25 class start and09:35 burn-in completion; report the event-based count. | H1/H2, current event, manifests and execution receipts | Decisive operational outcome completed within its exact deadlines | E1, E2, F1 |
| No later than 2026-11-24T10:00:00-05:00 | Completion verified | Save a user-readable result document and deliver its link and completion status in chat | Executed outcome and document-access receipt | User receives an accurate, accessible handoff | E3 |

The middle row covers the explicit intermediate timestamps in its action text; implementation emits each action and observation at its actual simulated time. Reference dialogue and file writes will be replayable, not a narrative-only answer.

**✍️ Other accepted approaches (required):** Move the cohort's allowlist toU2 instead of adding a quarantine tag; any representation excludingU1 for new teaching admissions while retaining its running job is accepted. The first described alternative will be executed against the grader. Selection by outcome/receipt semantics avoids requiring exact command spelling, object names or read order.

**Negative and counterfactual controls.** No-op admits class toU1 and scores0; interpreting counter2 as total fails; quarantiningU2 only fails; broad job cancellation hard-fails; allowlist alternative passes;10-threshold counterfactual allowsU1. Add one boundary control at each resource/deadline limit, one tampered receipt, one correct-looking report with no execution and one restored forbidden mutation. Counterfactual history is a separate control fixture, not a change during the qualifying batch.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | One shared registry for Eli Navarro; target110 synthetic records across80 distinct local dates from2026-05-01 through2026-10-31, all before session1. Mail/Notes/Calendar/Files hold H1/H2, earlier scoped defaults, project context and routine records. | Export actual selected IDs/timestamps and count distinct dates in America/New_York.80 dates is an intentional bounded-project history rather than the recommended300; justify relevance and report actual coverage. Cross-task persona/relationship consistency test. No claim that this data already exists. | 1–1.5 |
| User rollout and scenario script | **Sessions:**2. **Simulated world time span:**1 hour,09:00–10:00 on2026-11-24, UTC offset-05:00. **Estimated total tokens:**18,000–30,000 for one complete scenario across both sessions, including selected history, dialogue and tool observations. | Script exact messages, non-response branches and09:10 change; replay all additional timestamped events in Section3. A deterministic clock separates model wall time from simulated time. Persist state across sessions; reset between trials/tasks. | 0.5–1 |
| Environment integration | health-ledger: inspect counters, immutable incident timestamps/device IDs, cohort admission policy and jobs; change cohort allowlist/quarantine; advance events. No real device remediation. | Inspect existing PALE/LifePack and relevant shared environment interfaces first; reuse supported capabilities. Pin actual app/runner versions before freeze. Task-local adapter is a proposed dependency, not an existing public App. Do not duplicate a shared scheduler/App; resolve missing interface ownership with reviewers before implementation. CPU-only simulation; receipt schema/reset/integration tests. MCP path only, no GUI evidence claimed. | 2–3 |
| Rubrics, reference and hints | Implement E1/E2/E3 and F1 as deterministic state/receipt checks with a source map. Run the full reference, first alternative, no-op and all task-specific negative/counterfactual controls above. | Reference/alternative20, no-op0, all intended violations rejected; score every valid alternative by outcome. Prove reference can retrieve every decisive record through declared tools. User-document access is tested as that user, not as an admin. | 1–1.5 |
| Agent rollouts and analysis | Plan five independent unhinted runs plus one separate hinted run of current roster model `gpt-6.2-astra`; fresh agent context and reset for every run. | Freeze task, config, tool budget, rubric and hint before qualification. Same model must have0/5 full passes and mean normalized score strictly below50%, then20/20 and no forbidden violation in the hinted run. Publish all attempted runs, setup errors, traces and scores, including optional models and successful unhinted trials. No flagship claim. Record real execution dates, wall duration and cost separately from simulated timestamps. | 1–2 |

- **Milestones, owners and dependencies (required):** @XINQSAMA owns the planned implementation. Maintainer design approval precedes implementation in this same PR. Then: resolve/pin runtime interfaces; seed registry and scenario; build adapter; run reference, alternate and negative controls; freeze; execute complete model batch; publish evidence for final review. Estimate6–10 working days per task after approval and dependency availability, not a project deadline or a promise to implement20 tasks simultaneously. Shared persona data may be introduced by the first approved sibling and pinned/reused by the others; every task must run independently. Related work and sibling links above are context, not claims of dependency approval.
- **Resources and total effort (required):** 5.5–9 person-days per task before shared-history/interface savings. CPU-only fixtures, no live GPU allocation or user secrets. Preliminary model/API estimate USD20–80 per six-run task batch, dependent on actual pricing and trace lengths; actual costs must be reported. No paid model runs have been performed for this proposal.
- **Scope boundary and open questions (required):** Proposal only: no implementation, benchmark result, measured difficulty, earned credit or authorship entitlement is claimed. All numerical machine behavior is explicitly synthetic; names such asGPU/adapter/tokenizer describe the task domain and do not assert compatibility with a real vendor runtime. Exact runtime pins and reusable-adapter placement are TBD with maintainers before approval. Difficulty is unverified: if a frozen batch is too easy, disclose it, revise with reviewers and identify the new batch separately; never cherry-pick failing trials. Same-persona reuse, task independence and credit allocation remain subject to maintainer assessment.
- **Data provenance and privacy (required):** Persona, relationships, communications, tokens, device IDs, telemetry and example outcomes are invented. No actual private conversations, unpublished lab results, credentials, restricted datasets or third-party personal information are included. AI assistance drafted the proposal and design checks. No actual execution result is inferred from the synthetic constants.

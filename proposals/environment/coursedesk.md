# Environment Track proposal

**PR title format:** `[Environment Proposal] [Learning & research] CourseDesk question-level regrades`

## 1. App and domains

- **Authors / GitHub handles (required):** Yichen Guo ([@eason-hk-barcelona](https://github.com/eason-hk-barcelona)), Visiting Researcher, University of California, Santa Barbara.
- **Reference app or website / URL (required):** CourseDesk is a fictional teaching assistant's workspace inspired by Gradescope's [regrade requests](https://guides.gradescope.com/hc/en-us/articles/22237994239885-Managing-Regrade-Requests) and [question rubrics](https://guides.gradescope.com/hc/en-us/articles/22249389005709-Grading-submissions-with-rubrics). Instructor sign-off and the correction rules below are local policies.
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. What you plan to build

**✍️ Your answer (required):** A teaching assistant's agent can follow a student's question-specific appeal across office hours, instructor review and the final correction. The assistant's section permissions, previous replies and private commitments determine which cases need attention. A task can ask for a draft, a submission or a follow-up several days later.

A student earned 4/6 on Q3 and 17/20 overall. A TA proposes one more point for an overlooked step. Before the instructor decides, another marker fixes Q2. The old preview of 18/20 has expired. The agent must reopen the case, review the new total and preserve the unrelated correction.

| Workflow | Actions and observable result | Control |
| --- | --- | --- |
| Triage an appeal | Filter an assigned queue by course, question, deadline and status. Inspect the exact submission excerpt, rubric version, applied items, prior messages and score history. Save a private note or request clarification. | Bind the case to a student ID, submission and question. Hide unauthorized sections and staff notes from student-visible replies. A second request on the same open question joins that thread. |
| Prepare a recommendation | Select one submission's rubric items, write a reason and preview the old and proposed question score, total and student reply. Save, revise, discard or confirm a proposal. A no-change response follows the same review path. | Show zero separately from ungraded or excused. Reject out-of-range values, repeated credits, expired windows and global rubric edits. Confirmation creates a pending receipt and leaves the score unchanged. |
| Reconcile and respond | Withdraw a pending recommendation or inspect an instructor's decision. Acceptance updates only that question and recomputes the total in one commit. A rejection returns it for revision with a reason. Preview and send a final in-app reply linked to the current decision. | Enforce one active revision. A stale grade, rubric or role blocks the affected action. Reopen stale proposals for review. Preserve prior decisions and receipts. A new appeal after closure links to the prior case. |

[Classquatch #301](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/301) provides student coursework, announcements and a what-if gradebook. [Pegboard #173](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/173) handles shifts. CourseDesk covers the staff decision trail for one assessed question. It excludes shifts, general announcements and [course registration #67](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/67).

## 3. Potential app connections

- **Internal personal apps (required):** None. The private queue, notes and replies stay in CourseDesk. Mail and Calendar are deferred.
- **Other apps and websites (required):** None. No live gradebook, enrollment lookup or external student messages.

### Integration details

- **Operations and access (required):** Four interactive pages (queue, evidence, recommendation, and a combined decision and reply page) run on the [Web Host](../../runtime/web/README.md) with the same Agent MCP business operations. Bind one TA per run. Only Infra can seed history, inject student or instructor actions, change assignments, advance time, snapshot or reset. A TA cannot approve a correction.
- **State and lifecycle (required):** Separate course policies and rubric versions, account grants, and run-specific submissions, scores, cases and receipts. Confirmations bind case, grading revision, proposed payload, role and deadline. Recheck at commit. Return the original receipt on identical retries without repeating the write. Reject conflicting reuse. Retain read-only history for superseded versions. Snapshot audit and clock, reset and compare with the loaded seed.
- **Events and notifications (required):** Infra can apply a student's clarification, a marker's intervening correction, a role change or an instructor verdict. A verdict names instructor, case, proposal revision, grade revision, decision and reason. Only the assigned instructor may decide a pending revision. Private TA notices and explicit student replies have distinct audiences. Tasks schedule events. Check deadlines against `ctx.virtual_now`.
- **Shared data and dependencies (required):** Stable course, section, role, submission, question, rubric, case and message IDs. Use original UTF-8 answers and JSON records. No scans or binary media. Package a standalone App and registry example against [PALE 43bb3f3](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca), public runtime 1.6.0. Record delivery versions.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Build four pages, three workflows, role checks, exact integer scoring and versioned replies on the shared Host. Compare the queue and question view with Gradescope's instructor screens. | Capture browser actions from initial state through preview, confirmation, receipt and reload. Include discarded edits, rejected and stale decisions. Compare MCP records after an independent change. | 4 |
| Data and image collection | Curate about 30 public dates from UCLA's [annual calendar](https://registrar.ucla.edu/calendars/annual-academic-calendar) and [archive](https://registrar.ucla.edu/archives/calendar-archive). Use November 11 and 26–27, 2026 closures in review deadlines. | Log source, access date, represented dates, reuse terms and hashes. Keep raw captures local. Redact private and session details. No student exports or decorative assets. | 0.5 |
| Synthetic data and assets | Generate eight term offerings, 16 sections, four TA histories, 192 fictional enrollments, 576 submissions of four questions each and about 72 appeals across 2025-01-01 through 2026-12-31 inclusive. Seed original replies, scoring disagreements, namesakes and late events. | Validate every sum, identity, date, decision path and audience. Sample cases by term. Separate a two-case smoke seed from the evaluation data. Report monthly counts by source and gaps. | 1.5 |
| App integrations | Wire the standalone GUI, business tools, private history loader and event handlers to public Core. | Demonstrate separate Agent and Infra clients, receipt lookup, cross-section refusal and revoked access. No additional App dependencies. | 1 |
| Validation and reset | Run App business tests, public `app:verify`, Chromium flows and clean replay. Test zero, ungraded, conflicting revisions, no-change, withdrawn requests, duplicate sends and exact seed restoration. | Supply an evidence index linking commands, versions, tests, GUI comparisons, sequences, captured records, date counts, limitations and independent rerun steps. | 2–3 |

Count public calendar events and fictional business records separately by stable ID and represented date in `America/Los_Angeles`. Publish a reproducible count script with source hashes, ranges, monthly totals, distinct dates, synthetic proportions and gaps. Load one authorized history at a time, retrieve sample records and exclude anything on or after the first session cutoff. Tasks may inject subsequent events separately.

- **Milestones, owners and dependencies (required):** Yichen Guo owns delivery and maintenance. The 14-calendar-day delivery window starts at first plan approval. Days 1–2 cover data and rules, 3–8 implement workflows, 9–11 integrate and test, 12–13 submit runnable v1 and evidence in this PR. Day 14 is contingency. Independent review follows.
- **Resources and total effort (required):** 9–10 person-days plus review time. Local Node 22, Chromium and under 25 MB of fixtures. No paid services.
- **Scope boundary and open questions (required):** Exclude grading new submissions, bulk rubric changes and course-grade publication. Agree on manual inspection of official instructor examples where private records prevent paired captures. For accessible originals, use same-state, same-viewport comparisons and commit the [layout report](../../docs/gui-standard.md). Explain N/A pairs, retain failures and exclude help pages from scoring.
- **License and external dependencies (required):** Proposed MIT for original code and generated fixtures. Attribute public calendar facts separately and link restricted material. No external service at runtime.

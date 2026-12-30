# Environment Track proposal

**PR title format:** `[Environment Proposal] [Learning & research] GradLeave academic absence approvals`

## 1. App and domains

- **Authors / GitHub handles (required):** Yichen Guo ([@eason-hk-barcelona](https://github.com/eason-hk-barcelona)), Visiting Researcher, University of California, Santa Barbara.
- **Reference app or website / URL (required):** GradLeave, a fictional graduate leave portal modeled on the [CUHK Graduate School online leave system](https://www.gs.cuhk.edu.hk/download/Leave_Guide_Student.pdf).
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. What you plan to build

**✍️ Your answer (required):** A graduate student can request permission to be away for a conference or research visit and check exactly which days the school has approved. One trip may cross a fellowship boundary. A partial approval, a revised invitation or a pending cancellation then changes what the student's agent can safely report or do.

The public guide illustrates leave requests, routing, status checks and cancellation. The school, fellowship rules and approval decisions below are fictional. For example, an invitation covers 28 July to 3 August. A fellowship ends on 31 July. If the first segment clears both reviews and the second awaits information, the student has authorization through 31 July only. An agent can supply evidence for August without withdrawing July. If the office then asks for a revised letter, a late approval for an earlier revision must leave August pending.

| Workflow | Student action and observable outcome | Control |
| --- | --- | --- |
| Prepare | Inspect personal study and funding periods, filing cutoffs and evidence rules. Create, edit or discard a draft. Preview non-overlapping, inclusive segments split after each applicable boundary, with separate routes and missing items. | Invalid intervals, overlapping active applications or missing evidence block submission. Recompute the preview after a boundary change. |
| Submit and address questions | Confirm the displayed set atomically. Each segment gets a receipt and separate supervisor then graduate-office review. A request for more information names the missing item and deadline. Append a dated text exhibit and resubmit that segment as a new revision, restarting review. | Only final approval grants days. Reject a stale decision, wrong reviewer or late response. A denied segment can be copied into a corrected draft. |
| Change dates | Propose a replacement for an approved future segment within its original policy period. Show old and proposed days together. Final approval replaces the old interval atomically. | Denial or withdrawal of the replacement preserves the old approval. Add days beyond a boundary through a separate linked segment. Reject conflicts at confirmation and final decision. |
| Withdraw and reconcile | Withdraw pending work directly. For an approved future segment, confirm a cancellation request. Existing days remain authorized until the office accepts cancellation. A denial retains them. Show effective date ranges, gaps, source decisions and receipts after every change. | Block simultaneous cancellation and amendment. Reject post-start changes and late decisions on closed revisions. Other segments keep their own status. Surface unapproved days when the departure date arrives. |

[Regalia #223](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/223) covers degree completion, [Bellnote #195](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/195) guardian reports, [Payleaf #183](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/183) employee leave and [Posterloft #408](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/408) conference participation. [Casefold #222](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/222) handles document requests between clients and professional firms. GradLeave adds independently reviewed academic date segments and an auditable answer for each day when plans change.

## 3. Potential app connections

- **Internal personal apps (required):** None. Notices, exhibits and receipts stay in the portal. Mail, Calendar and Files are deferred.
- **Other apps and websites (required):** None. The public references are offline design and data sources. No live institutional access.

### Integration details

- **Operations and access (required):** The student uses four pages in PALE's [Web Host](../../runtime/web/README.md) (history, request editor, review path, and coverage with cancellation). An Agent MCP client can read and update the same records under the same permissions. Each run binds one student. Only Infra loads histories, applies staff decisions, advances time, snapshots or resets. No student-facing approval action.
- **State and lifecycle (required):** Separate policy versions, account-specific boundaries and run-local request histories. Confirmations bind the displayed revision, policy and state version. Stale forms require review. Identical retries reuse the request ID and receipt. Changed payloads under an accepted ID fail. Recheck the virtual clock and permissions at commit. Export audit and snapshots before reset, then verify the loaded records and clock return with no later effects.
- **Events and notifications (required):** Infra applies a dated boundary correction to future drafts, a review decision or a cancellation response. A review event names segment, revision, assigned actor, stage, decision and any deadline. An information request creates a student-visible notice for that revision. Existing submitted periods retain their policy snapshot. Compute overdue status against `ctx.virtual_now` on read without modifying records. Tasks set timing.
- **Shared data and dependencies (required):** Stable student, policy, request, segment, revision and event IDs. Evidence is inline UTF-8 text with source label and date. No binary assets. The package runs independently with the shared runtime and its own registry example. Target runtime 1.6.0 (Core API 1.2.0) and Web Host at [43bb3f3](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca), with exact delivery versions recorded.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Build four pages and workflows on shared Host controls. Use the CUHK guide's application, history, status and cancellation screens for manual comparison. | Browser sequences from initial state through action, confirmation, result and reload. Include conflict, denial and withdrawal. Verify persisted changes by MCP and refresh after an independent update. | 4 |
| Data and image collection | Curate public dates from Hong Kong's [2025](https://www.info.gov.hk/gia/general/202405/03/P2024043000417.htm) and [2026](https://www.info.gov.hk/gia/general/202505/16/P2025051300353.htm) calendars and CUHK's [2025–26](https://www.gs.cuhk.edu.hk/download/UniversityAlmanac202526.pdf) and [2026–27](https://www.gs.cuhk.edu.hk/download/UniversityAlmanac202627.pdf) postgraduate almanacs (about 35 holidays and 10 term intervals). Record URLs, retrieval and occurrence dates, reuse terms and source hashes. | Check public holidays used in filing deadlines and November 2026 term boundaries used in the preview. Count source intervals once. Keep raw captures local. Redact personal and session details. No copied branding or student data. | 0.5 |
| Synthetic data and assets | Generate 24 independently loadable student histories, about 60 trips and 80 segments across 2025-01-01 through 2026-12-31 inclusive. Use a fixed seed, varied academic cycles and amendment outcomes. Every identity, fellowship, invitation and decision is fictional. Keep a separate two-trip smoke fixture. | Reconcile dates, routes and effective intervals. Report monthly counts by source, real and synthetic portions, gaps and reviewed examples. | 1.5 |
| App integrations | Package the student GUI, MCP operations, Infra events and account-scoped history loader. No external App links. | Demonstrate an isolated package with separate Agent/Infra clients, visible versioned receipts, forbidden access and retry behavior. | 1 |
| Validation and reset | Run business tests, public app:verify, Chromium workflows and independent clean-run replay. Include partial approval, overlapping revisions, cancellation denial, same-ID retries and cross-account access controls. | Supply commands, pinned versions, test outcomes, ordered captures and coverage report in one evidence index. Document failures and rerun instructions. | 2–3 |

Count actual delivered records by stable ID and represented event time in `Asia/Hong_Kong`. Use calendar occurrence dates, filing timestamps and decision timestamps. Publish the counting script, source hashes, exclusions, per-source and globally distinct dates, range and monthly gaps. Demonstrate loading separate student histories and retrieving the counted records. Flag invalid dates. Load only facts known by the scenario start, including future dates already published. Keep later private decisions in the Infra event schedule.

- **Milestones, owners and dependencies (required):** Yichen Guo owns implementation and maintenance. Following first plan approval, use calendar days 1–2 for policy and data, 3–8 for business flows and pages, and 9–11 for integration and testing. By day 13, submit the runnable package, setup instructions, fixtures, evidence and remaining gaps in this PR. Keep day 14 for contingencies. Independent review follows.
- **Resources and total effort (required):** Estimated 9–10 person-days. Local Node 22 and Chromium, under 20 MB for fixture data, no paid service. Reviewer waiting time is additional.
- **Scope boundary and open questions (required):** Exclude enrollment changes, medical or immigration decisions, travel bookings and post-start amendments. The live university portal requires private access. Agree a manual comparison using official guide screens for unavailable originals. Follow the [GUI standard](../../docs/gui-standard.md) for accessible paired captures and layout reports. Mark inaccessible pairs N/A with reasons and retain failed captures. Never score help pages as original screens. Please confirm whether the public calendar references need additional coverage. The portal has no public feed of individual leave records.
- **License and external dependencies (required):** Proposed MIT for original code and generated records. Document third-party facts separately and link restricted sources. No hosted service or institutional credentials needed.

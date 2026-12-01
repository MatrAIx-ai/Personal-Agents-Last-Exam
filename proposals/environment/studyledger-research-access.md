# Environment Track proposal: StudyLedger research data agreements and access

## 1. App and domains

- **Authors / GitHub handles (required):** TBD — add your name and GitHub handle.
- **Reference app or website / URL (required):** [Open Science Framework](https://osf.io/), as a reference for research projects, collaborators and project files. StudyLedger’s agreement-review workflow is original and synthetic; it does not claim to reproduce OSF functionality.
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. What you plan to build

**✍️ Your answer (required):** Build StudyLedger, a resettable research-project portal for reviewing data-use agreements and managing access to restricted research datasets. An agent can inspect a project’s current agreement, check which people and uses are authorized, request access to a specific dataset version, prepare an abstract for review, and track approval, expiration or access changes. Version-bound approvals and dated review windows make it possible to test whether an agent respects the agreement in force instead of relying on an outdated draft or a general project-level permission.

This is a fictional research workflow, not legal advice or a system for real participant data. It complements Task proposal [#317](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/317), which could use the App, but does not depend on that Task.

## 3. Potential app connections

- **Internal personal apps (required):** None in v1. StudyLedger is independently usable through its own MCP interface. Mail or Files connections can be considered later if a concrete workflow requires them.
- **Other apps and websites (required):** OSF is a workflow reference only. No external service or real account is required at runtime.

### Integration details

- **Operations and access (required):** Provide MCP tools for reading projects, agreement versions, dataset manifests, access grants and review status; for requesting scoped access; and for creating, submitting, approving or rejecting versioned review packages. Trusted Infra operations load/reset a run, inspect snapshots and apply scenario events. The Agent cannot apply Infra events or alter hidden evaluation state. No GUI is in scope for v1.
- **State and lifecycle (required):** Keep persisted state isolated by App and run. Seed and reset deterministic project data; use stable IDs, version checks and idempotent writes. A review decision applies only to the exact agreement and abstract versions reviewed. Reads report the virtual time used to evaluate deadlines and access status. Concurrent updates and stale-version writes must return explicit conflicts rather than silently overwrite state.
- **Events and notifications (required):** Accept Infra-only events for an agreement revision, collaborator departure, dataset-release change or review decision. Events identify stable project/agreement IDs and expected versions; invalid or stale events are rejected with a receipt. No background scheduler or automatic email delivery is included in v1.
- **Shared data and dependencies (required):** Use the public runtime and Core API available on `main` at implementation time. The App runs as a standalone package with no required sibling Apps, external services or private cross-App state access.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Implement the standalone MCP App, project/agreement/access workflows, version-bound reviews and Infra event handlers. No GUI in v1. | Business tests cover allowed and denied reads/writes, stale versions, changed agreements, review decisions and event receipts. Confirm no GUI is claimed. | 3–4 |
| Data and image collection | No participant data, user-generated content or images. Use public research-workflow documentation only to ground terminology and field choices; do not redistribute restricted material. | Record source URLs, access dates and reuse decisions. Confirm no real personal or research-participant data is included. | 0.25–0.5 |
| Synthetic data and assets | Generate reproducible synthetic records covering 2025-01-01 through 2026-12-31: several projects, agreement versions, dataset releases, collaborators, access requests and review decisions. Use public documentation captured around November 2026 as a terminology reference; label all generated transactions synthetic. | Provide a deterministic generator, stable IDs, monthly/source coverage and gap report, provenance notes, representative records and a load/query demonstration. Keep smoke fixtures separate from the delivered evaluation dataset. | 2–3 |
| App integrations | No cross-App integrations in v1. | Confirm the package starts and completes workflows without Mail, Files or external service credentials; document integrations as deferred, not implemented. | 0.25 |
| Validation and reset | Test business rules, public-runtime MCP workflows, seeded-history loading, reset and restart behavior. | Provide exact commands, runtime/Core versions, reproducible reports and an evidence index. Verify reset isolation and that expired or unauthorized access is not exposed. | 2–2.5 |

- **Milestones, owners and dependencies (required):** The author (TBD) will refine the design, implement after plan approval, then attach validation evidence in the same PR. Target v1 delivery within the Environment Track’s 14-calendar-day window after first plan approval. Depends on the public runtime/Core only; #317 is a possible consumer, not a blocker.
- **Resources and total effort (required):** Estimate 7.5–10 person-days. Synthetic data generation and local testing require no paid APIs, hosted accounts or significant storage.
- **Scope boundary and open questions (required):** No real research data, legal interpretation, IRB workflow, identity provider, external repository deposit, automatic publication, background scheduler or GUI in v1. Review whether agreement clauses and synthetic scenarios are sufficiently realistic during design review; resolve any access-policy ambiguity before implementation.
- **License and external dependencies (required):** Original code and synthetic records use the repository license. OSF and public documentation are references only; no external service is needed at runtime and no third-party screenshots or assets are redistributed.
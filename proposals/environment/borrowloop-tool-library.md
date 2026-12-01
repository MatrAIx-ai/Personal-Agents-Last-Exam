# Environment Track proposal: BorrowLoop community tool library

## 1. App and domains

- **Authors / GitHub handles (required):** TBD — add your name and GitHub handle.
- **Reference app or website / URL (required):** [Berkeley Public Library Tool Lending Library](https://www.berkeleypubliclibrary.org/locations/tool-lending-library), as a reference for borrowing eligibility, catalog and lending workflows. BorrowLoop itself is fictional; no real library account or inventory is used.
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** Home & utilities

## 2. What you plan to build

**✍️ Your answer (required):** Build BorrowLoop, a resettable portal for a fictional neighborhood tool library. An agent can search tools and individual copies, check membership and training eligibility, reserve an available copy, manage a waitlist, and track pickup, renewal and return. The App distinguishes a catalog listing from the status of each physical copy, and handles staff-reported damage, maintenance holds and availability changes. These workflows let tasks test whether an agent respects eligibility, scheduling and item condition rather than treating inventory as a static shopping list.

BorrowLoop is a simulated lending service, not a real tool checkout system or a source of tool-use instructions.

## 3. Potential app connections

- **Internal personal apps (required):** None in v1. The App records reservations and checkout status itself; Calendar and Mail connections are deferred unless a later workflow demonstrates a need.
- **Other apps and websites (required):** Berkeley Public Library’s public tool-lending pages are a workflow reference only. No external service, real account or live inventory is required at runtime.

### Integration details

- **Operations and access (required):** Provide MCP tools to search catalog items and copies, inspect membership and training eligibility, create or cancel reservations, join or leave waitlists, check out an eligible reservation, request renewal and record a return. Trusted Infra operations seed/reset a run, inspect snapshots and apply staff or inventory events. The Agent cannot apply Infra events or alter hidden evaluation state. No GUI is in scope for v1.
- **State and lifecycle (required):** Persist state separately by App and run. Seed deterministic branches, members, training records, catalog items, physical copies and lending history. Use stable IDs, idempotent writes and version checks; stale updates return explicit conflicts. A reservation is not a checkout, and a return is not complete until recorded. Reads report the virtual time used to evaluate reservation and due-date status.
- **Events and notifications (required):** Accept Infra-only events for copy availability, damage or maintenance holds, staff-confirmed pickup/return, and membership or training-status changes. Events refer to stable IDs and expected versions; invalid or stale events are rejected with an explicit receipt. No background scheduler, automatic reminder delivery or external notification is included.
- **Shared data and dependencies (required):** Use the public runtime and Core API available on `main` at implementation time. The App runs as a standalone package without required sibling Apps, real accounts, external services or private cross-App state access.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Implement the standalone MCP App, catalog, copy-level inventory, eligibility, reservations, waitlists, checkout, renewals and returns. No GUI in v1. | Business tests cover availability races, eligibility and training denials, waitlist transitions, staff events, stale versions and idempotent retries. Confirm no GUI is claimed. | 4–5 |
| Data and image collection | No real member data, inventory exports or images. Use publicly available borrowing-policy pages for workflow terminology; do not redistribute reference-site images. | Record source URLs, capture dates and reuse decisions; verify that no real patron data or unlicensed media is included. | 0.25–0.5 |
| Synthetic data and assets | Generate reproducible synthetic records covering 2025-01-01 through 2026-12-31, such as a few branches, 50 catalog items, 100 physical copies, member/training records and lending histories. Public policy pages captured around November 2026 may ground workflow terminology; all BorrowLoop inventory, accounts and transactions are synthetic. | Provide a deterministic generator, stable IDs, monthly/source coverage and gap reports, provenance notes, representative records and a load/query demonstration. Keep smoke fixtures separate from the delivered evaluation dataset. | 2–3 |
| App integrations | No cross-App integrations in v1. | Confirm the package starts and completes workflows without Mail, Calendar or external credentials; identify these connections as deferred, not implemented. | 0.25 |
| Validation and reset | Test business rules, public-runtime MCP workflows, history loading, reset isolation and restart behavior. | Provide exact commands, runtime/Core versions, reproducible reports and an evidence index. Verify that future-dated history is not exposed before the run clock and that resets restore the expected inventory. | 2–3 |

- **Milestones, owners and dependencies (required):** The author (TBD) will refine the design, implement after plan approval, and attach validation evidence in the same PR. Target v1 delivery within the Environment Track’s 14-calendar-day window after first plan approval. Depends on the public runtime/Core only; no related proposal is a blocker.
- **Resources and total effort (required):** Estimate 9–12 person-days. Local development and synthetic-data generation require no paid APIs, hosted services or significant storage.
- **Scope boundary and open questions (required):** No real reservations, payments, legal agreements, tool-use tutorials, safety certification, identity provider, external notifications, GUI or physical-tool control in v1. Resolve during design review whether membership eligibility and training prerequisites should be modeled per tool category or per individual copy.
- **License and external dependencies (required):** Original code and synthetic records use the repository license. The reference site is documentation only; no external service is needed at runtime and no third-party images or assets are redistributed.
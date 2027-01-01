# Environment Track proposal

## 1. App and domains

- **Authors / GitHub handles (required):** @FanFan2021
- **Reference app or website / URL (required):** Uber — https://www.uber.com/
- **Primary domain (required):** Travel & commuting
- **Secondary domains (optional):** None

## 2. What you plan to build

**✍️ Your answer (required):** Proposal for an Uber-based TravelBench environment covering the rider experience: pickup and destination selection, ride options with fare and pickup-time estimates, ride booking and status tracking, cancellations, and trip history with receipts. Dispatch and payments will be simulated within the environment to support reproducible personal-agent evaluation.

The initial scope focuses on on-demand rides. The environment will let personal agents compare available options against a user's budget, passenger count, preferences and arrival-time constraints, then complete and inspect a simulated ride. Relevant exception paths include unavailable vehicles, changed or expired quotes, driver cancellations and cancellation fees.

## 3. Potential app connections

- **Internal personal apps (required):** None required in v1. Calendar-based trip planning and receipt delivery to Mail are possible future extensions; neither is a delivered v1 connection.
- **Other apps and websites (required):** None required in v1. Uber is the reference product; no live Uber account, dispatch or payment service is used at runtime.

### Integration details

- **Operations and access (required):** Plan a rider-facing web interface and MCP tools for location selection, ride-option lookup, booking, status lookup, cancellation, trip history and receipt lookup. Both entry points will use the same business state. Platform setup, seed loading, reset, snapshots and scenario-event injection will remain separate from agent-facing operations. Exact tool names and runtime versions will be finalized during design review.
- **State and lifecycle (required):** Separate reference locations and ride types from account-owned trips and run-specific dispatch/payment state. Use deterministic fixtures and the run's virtual clock. Booking and cancellation return observable trip records; retried writes must not duplicate rides or charges, and stale updates must not silently overwrite newer state. Reset restores the declared starting fixtures.
- **Events and notifications (required):** Plan scenario-controlled driver assignment, arrival, trip start/completion and driver cancellation events. Status changes are visible through the app and MCP tools. Cross-app notifications are outside v1. Event payloads and allowed transitions will be specified during design review.
- **Shared data and dependencies (required):** Synthetic rider, location, vehicle, quote, trip, payment and receipt records linked by stable identifiers. The App package will run with the shared runtime and its declared packaged fixtures, without another App or a live maps/payment service. Runtime/package versions will be pinned for implementation and validation.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Build location entry, ride comparison, booking confirmation, active-trip status, cancellation, history and receipt views, with corresponding MCP operations. Use accessible Uber rider screens as visual references. | Working end-to-end ride lifecycle; reference/implemented screenshots and ordered GUI action/result sequences, including relevant errors, checked against MCP-visible state. | TBD during design review after page and tool scope is fixed. |
| Data and image collection | Record accessible public product references and screenshot sources. No private rider or driver data is collected. Identify any reusable visual assets and their permissions before packaging. | Source/date and reuse records; distinguish reference screenshots from redistributable assets and verify packaged media. | TBD after reference and asset inventory. |
| Synthetic data and assets | Generate deterministic locations, ride options, quotes, trips and receipts, including successful rides and exception paths. Plan historical fixtures spanning 2025-01-01 through 2026-12-31. Public reference material from around November 2026 will be sought where available; unavailable history and all simulated fares/trips will be explicitly identified. | Monthly coverage report, generator seed/version, real-versus-synthetic provenance and consistent trip/payment/receipt records. Full dataset counts will be agreed during design review, separately from smoke fixtures. | TBD after dataset scale is agreed. |
| App integrations | None in v1; Calendar and Mail remain future extensions. | Standalone operation on the declared shared runtime. | N/A: no delivered cross-app connection. |
| Validation and reset | Check core business operations, public-runtime MCP access, GUI workflows, history loading and repeatable resets. Include duplicate requests, stale quotes, unavailable rides, driver cancellations and fee calculations. | Reproducible commands, pinned versions and an evidence index linking workflow screenshots, test outcomes and data-coverage results after implementation. | TBD after the validation matrix is agreed. |

- **Milestones, owners and dependencies (required):** @FanFan2021 owns the proposal and implementation. Sequence: finalize design and fixture scope; implement the core ride lifecycle and interfaces; validate workflows/reset and assemble evidence in this PR. Plan v1 around the repository's 14-calendar-day window after plan approval; finalize the work estimate during design review. No blocking dependency on another environment PR.
- **Resources and total effort (required):** TBD during design review by summing the workstreams after fixture scale and interface details are fixed. Plan local development and validation with packaged fixtures; no live dispatch, paid map API or payment processing is required at runtime. Storage and collection costs will be estimated after the asset inventory.
- **Scope boundary and open questions (required):** v1 covers the on-demand rider experience. Uber Eats, driver-side workflows, real payments, live dispatch, scheduled rides and flight-linked pickup adjustments are excluded. Related proposal: [Curbline #169](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/169) focuses on scheduled rides and flight-linked airport pickups; this proposal focuses on on-demand rides and rider-facing interaction. Final location coverage, ride types, quote/fee rules, dataset counts and historical-reference availability will be resolved in design review before implementation.
- **License and external dependencies (required):** Follow the repository's MIT license for contributed code. Record source and reuse permissions for any external assets; do not assume Uber branding or screenshots are covered by that license. No live external service is required at runtime.

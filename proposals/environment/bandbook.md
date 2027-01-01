# Environment Track proposal

## 1. App and domains

- **Authors / GitHub handles (required):** Andre Shmelkov (@shmlkv)
- **Reference app or website / URL (required):** Not1MM (https://github.com/mbridak/not1mm), a reference for contest logging. Bandbook simulates a private log with original club rules.
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** None

## 2. What you plan to build

**✍️ Your answer (required):** Two operators worked the same station on opposite sides of midnight. Should both contacts count? An agent can reconcile shift notes, preview duplicate assignments, add missing contacts, correct a clock error with a reason, void a copied line and report the revised score. Each session defines whether switching modes earns another contact. A late batch can change which line earns credit. The original slips and edit history let a reviewer check how the agent reached its total.

## 3. Potential app connections

- **Internal personal apps (required):** None.
- **Other apps and websites (required):** None. No radio interface, callsign lookup or contest submission.

### Integration details

- **Operations and access (required):** Agent stdio MCP tools bandbook.search, bandbook.preview and bandbook.score are read-only. Sandbox adds bandbook.add, bandbook.correct and bandbook.void. Infra owns env.load_seed, env.snapshot, env.reset, env.advance_time, env.apply_event and event receipts.
- **State and lifecycle (required):** One bound account per App and run. Infra loads a history through a UTC cutoff. Snapshot includes the raw lines and audit trail. Reset restores the last seed and clock in a fresh epoch. Writes return committed status and version. Stable request IDs protect retries and stale versions fail.
- **Events and notifications (required):** Infra sends bandbook.late_batch with a session ID, unique batch ID and ordered contact lines. A slip at 23:31 UTC can displace the 23:33 winner. Identical imports have one business effect. Changed retries fail. No outgoing notifications.
- **Shared data and dependencies (required):** Bound person and account, session IDs, session-local line IDs and simulated operator codes. No attachments. Node 18+ and the public PALE runtime 1.6.0 (Core 1.2.0) suffice.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Six MCP tools and one batch event. Reuse public launcher and contracts. | Check UTC boundaries, two duplicate rules, score deltas, audit history and atomic rejection. MCP only, no GUI screenshots. | 2 |
| Data and image collection | Private log without public business listings, media or website history. | No scraping or external personal data. | N/A |
| Synthetic data and assets | Generate 24 monthly sessions and 192 contacts from 2025-01-01 through 2026-12-31, plus a seven-line smoke subset. | Report SHA-256, UTC dates, gaps and monthly counts for both. Check operator handoffs, exchanges and time windows. | 1 |
| App integrations | No receiving Apps or services. | No delivery claims. | N/A |
| Validation and reset | Unit tests, real stdio clients, candidate and base validators, reproducible evidence index. | Compare raw-log reference scores, replay late batches, test permissions, conflicts, cutoff loads, run isolation and reset. | 1.5 |

- **Milestones, owners and dependencies (required):** Andre will align the local prototype with design review, audit the synthetic sessions, then reproduce tests and document findings within six calendar days of approval. No blocking PRs.
- **Resources and total effort (required):** 4.5 person-days. Local CPU, under 10 MB for App and seeds. No model, API or data purchase costs.
- **Scope boundary and open questions (required):** Confirm MCP-only scope during design review. Closed fictional contests with per-mode points and no multipliers. No RF transmission, equipment control, public leaderboard or external publication.
- **License and external dependencies (required):** MIT code and synthetic data. No copied Not1MM code, branding or assets. No hosted components. Codex assisted with the prototype, data generator, tests and documentation.

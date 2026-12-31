# Environment Track proposal

## 1. App and domains

- **Authors / GitHub handles (required):** Andre Shmelkov (@shmlkv)
- **Reference app or website / URL (required):** [Fountain Pen Companion](https://github.com/ujh/fountainpencompanion). Nibbook independently models a private writing and care journal.
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** None

## 2. What you plan to build

**✍️ Your answer (required):** Which pen can Maya pack for a trip without smearing the thin pages in her notebook? A clean sample on office paper says little about the travel insert. One promising pen is on loan and another sample has a correction. An agent can check each pen’s current fill against the exact paper and latest observation, then explain its choice or log a change of ink following Maya’s flush rule.

## 3. Potential app connections

- **Internal personal apps (required):** None. The journal holds all observations.
- **Other apps and websites (required):** None. The reference site supplies no account or catalog data.

### Integration details

- **Operations and access (required):** Agent stdio MCP exposes nibbook.list, nibbook.history, nibbook.fill, nibbook.sample, nibbook.empty, nibbook.flush and nibbook.correct. Infra manages env.load_seed, env.snapshot, env.reset and env.apply_event. The scenario profile allows reads. Sandbox permits journal writes.
- **State and lifecycle (required):** One bound owner account per App run. Replay each pen’s dated entries through the supplied clock. Snapshots include journal state. Reset restores the loaded seed and clock in a new epoch. Core confirms commits with a version, rejects stale writes and deduplicates identical request IDs while refusing changed retries.
- **Events and notifications (required):** Infra can apply nibbook.return with id kite and loan_id desk. A matching open loan closes and the pen becomes available, retaining its fill. No notifications.
- **Shared data and dependencies (required):** The binding identifies the person, account and pens. Fill and sample IDs are unique within the journal. No attachments. Runs independently with Node 18+ and PALE public runtime 1.6.0, Core 1.2.0.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Reuse the public launcher and Core schemas. Build seven MCP tools and one return event. | Check availability, one active fill, flush before ink changes, paper identity and correction history. MCP only, no GUI. | 1.5 |
| Data and image collection | Private journal with fictional records and no media. | No website collection or screenshot reuse. | N/A |
| Synthetic data and assets | Author a three-pen demo and a deterministic rotation of 12 pens, 18 inks and four papers from 2025-01-01 through 2026-12-31. | Check 3–6 entries per month, UTC dates, gaps, fixture hashes, ownership and realistic writing observations. All records synthetic, including November 2026. | 1 |
| App integrations | No external or receiving Apps. | No dependencies to demonstrate. | N/A |
| Validation and reset | Exercise business rules, real stdio calls, public verifier and clean base validator. | Publish commands, versions and coverage. Test cutoff loading, invalid transitions, permissions, retries, conflicts, reset and run isolation. | 1 |

- **Milestones, owners and dependencies (required):** Andre will confirm the interface at design review, reconcile the prototype with approved scope, review the fixtures and reproduce validation within five calendar days of approval. No blocking PRs.
- **Resources and total effort (required):** 3.5 person-days, local CPU and under 10 MB of App data. No model or hosting costs.
- **Scope boundary and open questions (required):** Please confirm MCP-only delivery. Loans begin in supplied history. Corrections amend observations and retain the original fill and paper. Bottle inventory, physical actions and public catalogs are out of scope.
- **License and external dependencies (required):** MIT code and original synthetic data. No reference assets or external services. Codex assisted with the design, implementation and tests.

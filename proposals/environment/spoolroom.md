# Environment Track proposal

## 1. App and domains

- **Authors / GitHub handles (required):** Andre Shmelkov (@shmlkv)
- **Reference app or website / URL (required):** Spoolman (https://github.com/Donkie/Spoolman). Spoolroom is an independent simulation of a private filament inventory with an added print reservation journal.
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** None

## 2. What you plan to build

**✍️ Your answer (required):** A 210 g bracket fits on a 320 g spool with a 100 g hold until a housemate uses 24 g. Can an agent preserve the earlier commitment and notice that the other blue spool is PETG? Spoolroom exposes material, diameter, color, remaining and free mass. Agents can reserve, revise, cancel or settle one print against actual usage. A journal lets reviewers distinguish a sensible replan from silently dropping someone else's job.

## 3. Potential app connections

- **Internal personal apps (required):** None in v1. A future agent could read a print brief in Notes.
- **Other apps and websites (required):** None. No slicer connection, printer control or online catalog.

### Integration details

- **Operations and access (required):** Agent stdio MCP spoolroom.list, reserve, revise, cancel and finish under the same namespace. Infra owns env.load_seed, env.snapshot, env.reset, env.apply_event, audit and clock management. Read-only scenario and writable sandbox profiles.
- **State and lifecycle (required):** One bound household account in each Core run. Replay the timestamped journal from initial grams. Return committed status and version. Deduplicate identical request IDs, reject changed retries and stale versions. Reset to last seed and clock with a new epoch.
- **Events and notifications (required):** Infra supplies spoolroom.loss with spool id and grams, for example pla-blue and 24. Reduce free stock at event time or reject if held stock would be spent. No notifications.
- **Shared data and dependencies (required):** Bound person, account and spool IDs. Jobs are unique across spools in the account. No attachments. Runs independently with Node 18+ and PALE public runtime 1.6.0, Core 1.2.0.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | MCP-only ledger, five tools and one event. Reuse PALE launcher and schemas. | Replay every prefix, guard mass and job ownership. No GUI or screenshot claims. | 1.5 |
| Data and image collection | Private household ledger only. | No public catalog, scraping or images. | N/A |
| Synthetic data and assets | Three smoke spools and a separate deterministic log of 24 plans and 24 outcomes from 2025-01-01 through 2026-12-31. | Count history[].at in Etc/UTC, report monthly totals, gaps and SHA-256. Verify early-clock rejection and complete retrieval. | 0.5 |
| App integrations | No receiving Apps. | No delivery claims or external dependencies. | N/A |
| Validation and reset | Business tests, public verifier, real MCP client and evidence index. | Check conflicting holds, actual usage, retries, permissions, reset, replay and run isolation. | 1 |

- **Milestones, owners and dependencies (required):** Andre will reconcile the local prototype with approved scope, then check fixtures and run the public verifier and MCP suite. Allow four calendar days after approval. No blocking PRs.
- **Resources and total effort (required):** Three person-days. Local CPU, less than 10 MB of App data, no API or GPU costs.
- **Scope boundary and open questions (required):** Confirm MCP-only scope in design review. Each print uses one spool. No substitutions, purchases or physical control. A fully private simulation has no external website history to reconstruct.
- **License and external dependencies (required):** MIT code and original synthetic records. Spoolman is a design reference only. No external runtime services or redistributed reference assets.

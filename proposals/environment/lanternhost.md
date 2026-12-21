# Environment Track proposal

## 1. App and domains

- **Authors / GitHub handles (required):** @YudingWang
- **Reference app or website / URL (required):** [Aternos support](https://support.aternos.org/) for the general start/stop and backup/restore workflow. LanternHost is an original synthetic co-op campaign hosting service with its own data and interface.
- **Primary domain (required):** Games & play
- **Secondary domains (optional):** None

## 2. What you plan to build

**Your answer (required):** A resettable hosting App lets a household inspect an authorized endpoint, restore a campaign export to it or deploy the export to an eligible free replacement, start or stop hosting, and confirm that invited guests can enter the loaded generation. It exposes the loaded version, host eligibility, charges and join receipts. This supports scenarios about choosing and preserving backups, hosting under existing authority, and handing a working endpoint to a group. Its first consumer is [Rafi's Task #399](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/399). The Task owns its campaign data, participation rules, schedule and rubric. [Beam #11](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/11) and [QuestShelf #234](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/234) cover game storefront and library workflows.

## 3. Potential app connections

- **Internal personal apps (required):** Files for Task-owned versioned exports via the shared asset/bundle contract. Mail or Messages for the Task to send the resulting endpoint to guests. The standalone App accepts a declared import asset and returns structured receipts. The Task's runner will use the shared adapter to schedule guest joins.
- **Other apps and websites (required):** None at runtime.
- **Operations and access (required):** Public MCP operations for status, restore, deploy, start, stop and join readiness. The Task may use the App operations directly. Trusted setup/reset/event interfaces seed runs and deliver guest arrival events. Agent actions cannot forge guest arrivals or change provider rules.
- **State and lifecycle (required):** Per-run account, original import assets, server generations, charges, invitation eligibility and receipts. Restore validates asset/version and expected generation before committing. Replays of the same request return the same outcome, and stale generation requests fail before writes or charges. A reset restores the seed and removes run-generated state.
- **Events and notifications (required):** Trusted arrivals identify the guest and invited endpoint. Successful joins record the resolved generation and actual join time. Stop, restart, invalid connection or stale generation may produce unsuccessful arrivals. The runner supplies event times. The App supplies authoritative outcomes.
- **Shared data and dependencies (required):** Core/Messaging and versioned Files asset references where integrated. Synthetic checkpoints use an original JSON save format. Stable identities are used for linked contacts and guests. The package will run independently with shared runtime and declared dependencies, including when imported data is supplied by a small fixture.

## 4. Construction plan and effort

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| --- | --- | --- | ---: |
| App construction | Reuse the local host and recovery prototype under `apps/lanternhost/`. Move reusable state and transaction rules behind the App manifest, service and MCP entry points. | End-to-end reset, restore/replacement, restart, join and charge workflows with invalid export, replay and stale-generation tests. | 3–5 |
| Data and image collection | Use synthetic hosting and campaign metadata. GUI and images are outside scope. | Provenance for each fixture group. | 0.5 |
| Synthetic data and assets | Build a small smoke fixture and separate declared 2025–2026 monthly hosting-history fixtures covering renewals, backup/restore and joins. Public help material informs the workflow. All account records and assets are synthetic. | Monthly counts, source notes, stable relationships and schema validation. Document any unavailable source fields. | 1–2 |
| App integrations | Demonstrate importing versioned Files assets. In #399, route the returned connection through Mail or Messages and observe a scheduled guest arrival through the shared runner. | Verify selected bytes, guest identity, loaded generation and actual join receipts, including wrong-version and wrong-endpoint controls. | 1–2 |
| Validation and reset | Run public-runtime MCP tests, native workflow tests and independent scenario resets. Capture ordered actions, state changes, revisions and receipts. | Reproducible commands, versions, logs, date coverage and integration evidence. | 1–2 |

- **Milestones, owners and dependencies (required):** @YudingWang proposes and maintains the App. After design approval, first extract the service, then implement and test the Files interface, then validate reset and the #399 integration. The Task-runner path will assess the open shared adapter work in [#322](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/322) and [#362](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/362).
- **Resources and total effort (required):** Approximately 7–12 person-days using the local prototype. Node.js and local fixtures. No third-party account, paid server, image generation or API budget required.
- **Scope boundary and open questions (required):** MCP and portable synthetic state only. App design review will confirm import schema and whether a separate fixture adapter is needed for scheduled guest actions. The package supplies hosting and import behavior without a graphical game client.
- **License and external dependencies (required):** Original service code and synthetic records will use the repository license, subject to repository review. Public help pages are workflow references. No third-party art, game code, downloads or live hosting are needed at runtime.

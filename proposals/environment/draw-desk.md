# Environment Track proposal

**PR title format:** `[Environment Proposal] [Games & play] Draw Desk for club organizers`

## 1. App and domains

- **Authors / GitHub handles (required):** [@BochengYin](https://github.com/BochengYin)
- **Reference app or website / URL (required):** [ACBLscore and the ACBL movement guides](https://www.acbl.org/club-corner/) for the workflow of moving players between tables. Draw Desk is an original fictional service.
- **Primary domain (required):** Games & play
- **Secondary domains (optional):** None

### Domain names

Games & play

## 2. What you plan to build

**✍️ Your answer (required):** A club secretary files a draft seating plan, handles vacancies at check-in and seals a final draw. A steward can inspect exactly which person held each seat when the draw was sealed and which table they visit in each round. A later roster change must never silently redirect an earlier card.

[TableRound #303](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/303) handles doubles entry and results. Its [v1 boundary](https://github.com/JunbinLu2000/Personal-Agents-Last-Exam/blob/3d17199376fd4620cb1f1550f49b987e6a87e620/apps/tableround/README.md#L94-L96) leaves organizer actions to Infra. Following the [interface inquiry](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/303#issuecomment-8088668393) and [review on #674](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/674#issuecomment-8233137217), this App gives an authorized organizer a separate business interface. Two examples are a four-club card night with 64 players over 12 rounds and a 12-person puzzle exchange with three tables over three rounds, no fixed seats and no substitute restrictions.

## 3. Potential app connections

- **Internal personal apps (required):** None for standalone filing. The optional private-card demonstration requires [Messages 1.0.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/apps/messages/tools.json) and the [chat v1 receive contract](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/apps/messages/contribution/contribution.json). The agent reads the sealed assignments, then sends cards in Messages. The host handles delivery through [Messaging](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/docs/app-integrations.md). Notes and Files remain separate inputs managed by [#674](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/674). Draw Desk has no inbox, delivery tool or access to personal accounts.
- **Other apps and websites (required):** None. No calls to or modification of TableRound. Any future import from its roster would require separate agreement and contract tests.

### Integration details

- **Operations and access (required):** Proposed `apps/draw-desk/` v1.0.0 on [public runtime 1.6.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/runtime/README.md), stdio MCP only. Bind the organizer to one club account per run. Core policy limits the steward to reads. The App checks event membership and ownership on every ID lookup, including history. No caller-supplied owner, recipient address or clock.

| Agent operation | Result and limits |
| --- | --- |
| `draw-desk.event.get` | List accessible events or read a released roster, stable seat IDs, vacancies, table IDs, filing windows, rule revision and effective record IDs. |
| `draw-desk.allocation.set` | Assign, replace or clear an eligible person's claim to a limited event perk before its cutoff. A prepaid meal is one example. No money moves. |
| `draw-desk.draft.submit` | File a complete round-by-table seat matrix against the stated roster and rules. A new accepted draft supersedes the previous draft. |
| `draw-desk.draft.withdraw` | Withdraw the named current draft while open. It remains in history. A later filing gets a new ID. |
| `draw-desk.draw.seal` | Explicitly confirm a full matrix and vacancy-to-person mapping against the current check-in revision. Commit atomically and lock immediately. A prior draft is optional. |
| `draw-desk.draw.get` | Read an authorized filing by ID, including stage, actor, revision, effective roster, time and all ordered table groups. Distinguish withdrawn, superseded and sealed filings. |
| `draw-desk.itinerary.get` | Given a seal ID and participant ID, return the same seal, revision, season seat, actual participant and ordered round/table pairs. Reject an absent player, draft or mismatched seal. |
| `draw-desk.history.list` | Page committed receipts in commit order with IDs, timestamps, rule and roster revisions, prior IDs and current status. Retrieve the original receipt by request ID after an uncertain write. |

- **State and lifecycle (required):** Isolate App, run, account and event. A seat persists across replacements. Each eligible attendee may occupy at most one seat. Validate round and table shapes, each seat appearing exactly once per round, roster membership and configured placement restrictions. Optional rules include fixed seats, cohort quotas, prior pair exclusions, equipment tags, zones for short transfers and a required opening table. Where configured, reject repeated seat pairs within a filing and across credited rounds. Evaluate all six pairings at a four-person table. Replacing a seat holder preserves that seat’s encounter history. A new holder can bring a different opening-table constraint. The desk checks a submitted schedule. It never constructs one, chooses a volunteer, resolves signed history or computes a Task score. Task authors supply versioned constraints and independently verify the business result.

  Require `request_id`, Core `expected_version` and the relevant event revision for writes. Reject stale requests, mismatched IDs, late submissions and unauthorized changes without disturbing the previous filing. Return the accepted ID, actor, virtual time and new revision. Retry an uncertain commit with identical arguments for the original receipt. An altered retry fails. Concurrent writes at the same version admit only one winner. Preserve complete filings and the seat-to-person map as of each commit. Indexed history uses commit order even when timestamps tie.

  The organizer sees released booking rules but never hidden eligibility lists or future corrections. A new check-in revision can supersede earlier inputs while preserving the draft as filed. No withdrawal or overwrite of an accepted seal. Reissue a damaged or incorrect card from that seal in Messages. Local retraction cannot establish that a receiver's previous copy disappeared. Preserve original and corrective deliveries independently, including misaddressed or public copies. A correction must never erase evidence of prior disclosure.

- **Events and notifications (required):** Infra uses `env.apply_event` for a versioned `checkin.update` with event ID, effective time, prior revision, vacancies, restricted substitution permissions and replacement rule records. Reject a premature or inconsistent change and any alteration to a sealed event. Commit once per event ID. Verify through `env.event_status` and organizer readback. The host orders check-in before a same-time seal and advances all clocks through `env.advance_time`. Advancing time alone releases no bulletin. Business windows are inclusive and use Core virtual time. No outgoing events from Draw Desk.
- **Shared data and dependencies (required):** Use bounded JSON for up to 64 seats, 16 tables and 12 rounds. Keep person IDs distinct from seasonal seats, with a separately bound directory for delivery and independent recipient verification. Use `env.load_seed` for validated, time-bounded history, `env.snapshot` for privileged evidence and `env.reset` to restore the original seed in a fresh epoch. No media, external network, persistent cloud service or additional package required beyond the shared runtime. The optional replay assembles Messages separately.

### Evidence for private cards

Extend the [current delivery replay](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/18887427a8839f44c54a0cf5cbd3e9318d88aa02/lifepacks/league-draw/adapter/RECEIPTS.md). Replace its synthetic organizer with a pinned MCP instance. No external messages or real recipients.

Run the four-club example twice with the same opening roster. In each run the meal can go to either volunteer before a vacancy exists. An incorrect meal choice can still be recorded. The substitution grant is separate and private. Only the authorized volunteer may take B6. A wrong choice must leave the seal open. In one history Sol starts at table 4, in the other Wen starts at table 10. The check-in change replaces July with September in the credited rounds and updates all four equipment blocks. The original draft must remain readable. Repeat the following checks independently for each history.

1. File a draft, apply the check-in change and seal a different draw. Check a filing at the inclusive cutoff and reject one tick later in a separate run. Capture the accepted receipt and read back its revision, seat holders and all 192 table groups. Independently transpose the groups into 64 ordered itineraries. Cross-check each against the App's own itinerary read. Include the 16 stationary players and the substitute. Exclude the displaced person.
2. Use `messages.send` and `messages.outbound` to prepare each private copy with participant ID, seal ID, revision and all 12 tables. The host calls `router.publish` on `channel.chat` using [the chat wire schema](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/apps/messages/schemas/router-message.schema.json). Verify `messages.receive` via `messages.get` in each bound destination. Check source ID, event lineage, actual sender, two-person audience, receiving account and commit time. Count 64 distinct correct latest copies and 768 table assignments. Record sender commit, delivery and any human acknowledgement separately.
3. Test lost responses and duplicate publication without a second delivery. Deny one route and expect 63 recipients. Test a stale seal, a wrong table, a card to the departed holder, a wall post and a corrected private resend. Inspect all committed destination versions in order, including earlier errors. A missing or incompatible receiver leaves delivery unverified. A desk receipt alone proves filing.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Eight organizer operations and one check-in event. Reuse Core validation, bindings, policy, time, versioning and reset. MCP only, no GUI. | Run both examples. Check edit, withdrawal, vacancy, supersession, immutable seal and readback. Reject obsolete versions and invalid matrices. | 3.5 |
| Data and image collection | Use the ACBL reference for workflow research only. Check permitted calendar facts for regional club schedules against [Employment New Zealand](https://www.employment.govt.nz/leave-and-holidays/public-holidays/public-holidays-and-anniversary-dates), including Canterbury and Marlborough in November 2026. No participant lists, images or copied manuals. | Record source URL, access date, event date, normalized fact hash, permission and attribution by field. Keep raw captures local. Flag any omitted or unverified public dates. | 0.5 |
| Synthetic data and assets | Generate 48 club events, two per month from 2025-01-01 through 2026-12-31 inclusive in Pacific/Auckland. Vary attendance, changes, closures and corrections. Use the calendar dates as sourced context only. Generate all people, clubs, transactions and round assignments. Keep separate small smoke fixtures. | Deliver seeded generator, source register and monthly counts by source with gaps. Reload complete and as-of partitions, check both endpoints, referential integrity, event ordering and absence of future data. Mark generated records explicitly. | 1.5 |
| App integrations | Standalone run and the Messages replay above. Pin both packages and runtime. Keep the portable desk independent of any LifePack. | Produce an account-by-account comparison of all 768 values, the seal and revision, receipt IDs, failures, duplicates and correction history. Use synthetic test accounts only. | 2 |
| Validation and reset | Run unit and data suites, separate Agent and Infra MCP clients, concurrent edits, denied scopes, restart, retry, cutoff and reset tests on Node 18 and 22. | Index exact commits, commands, evidence and remaining manual checks in `evidence/README.md`. Check public contracts, `app:verify`, reset epoch and baseline state, plus upstream base-runtime compatibility. | 2 |

- **Milestones, owners and dependencies (required):** @BochengYin owns the package, data and replay. From first approval, plan calendar days 1–5 for business operations and fixtures, 6–8 for history, 9–11 for integration and 12–13 for verification and submission. Reserve day 14 for fixes within the [bot's UTC deadline](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/docs/review/proposal-lifecycle.md#environment-first-version-deadline). Submit the runnable version, tests and evidence in the same Environment PR. #674 can pin the verified build for its own independent replay and subsequent model validation. #303 can proceed independently.
- **Resources and total effort (required):** 9.5 person-days, one CPU workstation and an estimated 250 MB of local fixtures and reports. No model usage, paid data, hosting or real transactions planned.
- **Scope boundary and open questions (required):** Confirm the rule types, limited perk allocation and immutable final seal at plan review. Exclude registration, scoring, automatic scheduling, payment, personal-message delivery and Task-specific policies. A new seal after finality or a direct TableRound connection would require a separate scope decision.
- **License and external dependencies (required):** MIT for original code, generated fixtures and documentation. Record third-party fact sources and applicable terms separately in `contribution/dataset.json`. Do not redistribute third-party software or page content. Runtime work is local and offline.

Planned repository-root checks after implementation:

```sh
node runtime/build-contracts.cjs --check
npm test --prefix apps/draw-desk
npm run app:verify -- --app apps/draw-desk --output .artifacts/draw-desk.json
```

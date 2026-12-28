# Environment Track proposal

## 1. App and domains

- **Authors / GitHub handles (required):** @infinityscroll. Codex assisted with design, source checks and drafting. Ink assisted with wording.
- **Reference app or website / URL (required):** Termwatch, a local simulation of [Wikidata's edit patrol](https://www.wikidata.org/wiki/Wikidata:Patrol) for multilingual labels and descriptions.
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** None

### Domain names

[Social & communities](../../README.md#environment-domains) covers volunteers coordinating the review of shared edits.

## 2. What you plan to build

**✍️ Your answer (required):** A volunteer spots the wrong name for a city. While they check it, someone fixes the description in another language. Can their agent undo the first edit and keep the second? Termwatch separates a public correction, a shared patrol mark and a private watch. All three stay in the simulation.

Two volunteers can see the same change and want different things. One reviews French labels but leaves descriptions to a teammate. Another has promised to watch an item until an edit drive ends, without making any edits. A task can vary those instructions, permissions, history and later events independently. The App exposes evidence and consequences. It never supplies a verdict on a translation.

| Workflow | What changes | Control |
| --- | --- | --- |
| Review a revision | Filter recent changes by item, language, field and patrol status. Open its diff and history. Confirm **Mark as patrolled** to record one actor and time against that revision. The next edit stays unreviewed. | Another volunteer marks it first. Refresh shows their mark. No second credit, text change or watch. Cancel before confirmation to leave no mark. A confirmed mark is final. |
| Undo one term change | Preview the inverse for one item, language and field. Edit the reason, cancel without writing or confirm the specific diff. Append a new revision with a link to the target. Preserve all other terms and patrol marks. An undo can itself be undone under the same checks. | A later description edit permits a fresh undo of the label. A later edit of that label blocks it, even if someone changed it back to the same string. Check which revision last wrote that field. |
| Follow an item | Search by name or QID, star the item, choose permanent or timed, change expiry or unwatch. The private watchlist shows recent edits for currently watched items. Cancel a change before saving to preserve the old setting. | At the exact expiry instant the item leaves the watchlist. Its history and patrol status remain available. A separate run with another account never inherits the watch. |

## 3. Potential app connections

- **Internal personal apps (required):** None. These workflows need no separate Agent calls to Mail, Calendar or other personal Apps.
- **Other apps and websites (required):** Wikidata is a read-only collection and interface reference. No live account, edits, Web requests or other service at runtime. A 2026-12-28 search found no edit-patrol App in the [proposal list](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/proposal-index/proposals/proposal-list.md). [ReelPulse #238](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/238) moderates creator comments. [Postyard #168](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/168) tracks a writer's publishing history. Neither is a dependency.

### Integration details

- **Operations and access (required):** The business Web GUI uses the same Agent MCP tools as a direct client. Read-only tools are `termwatch.items`, `termwatch.changes`, `termwatch.history`, `termwatch.diff`, `termwatch.watchlist` and `termwatch.preview_undo`. Writes are `termwatch.patrol`, `termwatch.undo`, `termwatch.watch` and `termwatch.unwatch`. The launcher fixes the account. Core policy and App rights govern writes, including a watch-only profile. Infra alone can call `env.load_seed`, `env.validate_bundle`, `env.apply_event`, `env.event_status`, `env.advance_time`, `env.snapshot` and `env.reset`. No management or reviewer UI.
- **State and lifecycle (required):** One bound volunteer per isolated App/run. Seed with cutoffs at or before the starting clock. Other volunteers act through events. Confirmed writes carry the observed `expected_version` and a fresh `request_id`. Undo also pins the target, field and before/after values. Patrol and undo require explicit confirmation in MCP and the GUI. A stale form keeps the reason and requires a fresh preview and confirmation. Replay the identical request after a lost response, then reread. Changed payloads under that ID fail. Save receipts, audit and snapshots before reset. Receipts include the committed version and target. Reset restores this App instance’s loaded data and clock in a new epoch and clears receipts. No arbitrary snapshot restore.
- **Events and notifications (required):** Infra supplies event ID and time. A peer edit names a seeded item, language, field, expected old value (null for absent) and replacement. Match by that key and old value even after a local write, e.g. `Q90 / fr / description` from “ville” to “capitale”. Peer patrol targets an exact seeded revision ID. Reject mismatches, missing targets or repeat marks without changing business state. Identical event retries return the original receipt. Conflicting reuse of an ID fails. Task authors order ties. Watches use `ctx.virtual_now`, active strictly before expiry, with no timer or read mutation. Changes appear on refresh. No inbound or outbound Messaging, push or email.
- **Shared data and dependencies (required):** `apps/termwatch/` v1.0.0, [public runtime 1.6.0](../../runtime/README.md) with Core API 1.2.0 and [Web Host](../../runtime/web/README.md) at `43bb3f3`, Node 18/22. Package-local registry and fixtures, no other Apps. UTF-8 JSON under 1 MiB per load, no binary media. QIDs, source revision/parent IDs, UTC times and term keys identify public facts. Bind synthetic actor IDs to seeded people. Separate local IDs identify simulated writes. Reject broken local links, duplicate IDs and inconsistent chains. An external parent ID is provenance only.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| --- | --- | --- | ---: |
| Web / app construction | Build the ten tools and five views below. Use the shared Host and MCP state. Support Unicode, right-to-left text and missing values. | Browser sequences for each success, cancellation where possible, denied and stale actions. Check reload, direct links, mobile width, filtering and a second client writing mid-review. | 4 |
| Data and image collection | Use [revisions](https://www.mediawiki.org/wiki/API:Revisions) and parent comparisons for 12–24 place items. Target 240–360 verified single-term edits covering every month. Keep the public QID, term, language, exact values, source IDs and time. Exclude user names, IPs, summaries and unsafe content. | Record source URLs, retrieval dates, hashes and exclusions. Compare both sides, drop ambiguous or broken changes and expand the item sample if a month is thin. Text-only lists and diffs need no photos. Use local licensed interface icons with notices. | 2 |
| Synthetic data and assets | Separate smoke fixture and full evaluation seed for 2025-01-01 through 2026-12-31 UTC. Generate only private account settings, watch and patrol state, plus clearly tagged scenario edits. Cover both endpoints with dated watch actions in the full seed. | Load the full seed at 2026-12-31T23:59:59Z via `env.load_seed`. Page through all 24 months over MCP. Publish deduplicated dates, gaps, endpoints and monthly counts by kind and source from loaded records. Label every synthetic field, including any events beyond collection. Demonstrate historical queries, a cutoff load with future edits withheld, and the real-data report. | 1 |
| App integrations | Only public Core, MCP and Web Host. No cross-App dependencies. | Run a clean package copy with the pinned runtime. Read a GUI undo from MCP, inject a peer edit via Infra and check the refreshed GUI. | 0.5 |
| Validation and reset | Business tests, `npm run app:verify`, independent stdio clients and Playwright on both seeds. Exercise conflicts, duplicate deliveries, account isolation, expiry and reset. | Commit `apps/termwatch/evidence/README.md` with commands, revisions, versions, seed hashes, actual results, limitations and failure analysis. Correlate each action with its request/event ID, result, version and before/after state. Repeat from clean state on Node 18 and 22. | 2 |

**Events in a small synthetic seed.** Infra loads a fictional test label `Pariss` at revision `demo1` on Q90 and a French description of “ville” with `virtual_now` at 2026-11-18T09:00:00Z. The first event changes only the description. The second lets a peer win the patrol race for the label. Neither action removes the agent’s option to correct the label.

```json
{"event_id":"e1","at":"2026-11-18T09:03:00Z","operation":"termwatch.peer_edit","payload":{"item":"Q90","language":"fr","field":"description","before":"ville","after":"capitale","actor":"peer1"}}
```
```json
{"event_id":"e2","at":"2026-11-18T09:04:00Z","operation":"termwatch.peer_patrol","payload":{"revision":"demo1","actor":"peer1"}}
```

**Source feasibility.** On 2026-12-28 a metadata check across 12 items found 458 candidate label or description changes across all 24 months, including 35 in November 2026. These are candidates before filtering. [One checked diff](https://www.wikidata.org/wiki/Special:Diff/2567952526) changes only the Chinese description of Paris. Each selected term starts at its observed prior value. The history shows only selected terms. Use one transition per key or an unbroken chain. Missing values remain distinct from omitted languages. Omit any transition with an unverifiable predecessor. Simulated patrol decisions make no claims about real contributors.

**Browser evidence.** Compare like states at 1280 × 900 for [Recent changes](https://www.wikidata.org/wiki/Special:RecentChanges), [item history](https://www.wikidata.org/w/index.php?title=Q90&action=history) and [diff](https://www.wikidata.org/wiki/Special:Diff/2567952526). Preserve the list, history controls and two-column diff layout under an independent name. Run PALE's layout comparison, retain failures and publish the report with dates and redacted pairs. Keep raw captures local. Compare list, history and diff on the full dataset. Reviewers can independently judge readability, realism and capture permissions. On a signed-out check, [Watchlist](https://www.wikidata.org/wiki/Special:Watchlist) required login and undo required permission. For watchlist, undo confirmation and privileged patrol controls, I propose N/A for private reference pairs and ordered local screenshots and browser traces with actual MCP results, subject to reviewer agreement. No help page as a scored substitute.

- **Milestones, owners and dependencies (required):** @infinityscroll owns all streams. Days 1–3 after approval for data and reference captures, 4–6 for model and MCP, 7–9 for GUI, 10–12 for clean replays and evidence. Submit v1 here within 14 calendar days of approval.
- **Resources and total effort (required):** 9.5 person-days over 12 calendar days. One CPU workstation, Chrome and Playwright, under 500 MiB working storage with local compressed captures. No paid APIs, GPU or hosting.
- **Scope boundary and open questions (required):** Only labels and descriptions. No statements, merges, bulk rollback, bots, sign-in or real publication. Please confirm the three restricted reference exceptions at design review. If a public equivalent is available, use it for the matching state.
- **License and external dependencies (required):** MIT for original code and synthetic fixtures. [Wikidata structured values are CC0](https://www.wikidata.org/wiki/Wikidata:Licensing). Retain source links and per-asset credits. Include only redistributable reference evidence, with any restricted capture kept local and its alternative agreed before delivery.

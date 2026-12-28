# Environment Track proposal

## 1. App and domains

- **Authors / GitHub handles (required):** @infinityscroll. Codex assisted with design, feasibility checks and drafting. Ink assisted with wording.
- **Reference app or website / URL (required):** Hourfold, a meeting planner based on the [World Time Buddy clock grid and time selector](https://www.worldtimebuddy.com/).
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

### Domain names

[Work & business](../../README.md#environment-domains) covers planning recurring calls for a distributed team.

## 2. What you plan to build

**✍️ Your answer (required):** A 9 am Friday meeting in New York falls at 2 pm, 1 pm and 2 pm in London over three consecutive weeks. Hourfold lets an agent spot the week that conflicts with a teammate's lunch break and move just that call before anyone puts a hold on a calendar.

A team lead wants to keep the same local start at headquarters. A support team handing over a shift every 168 hours wants a fixed UTC schedule. The agent needs to know which promise the user made, whose hours matter and whether it may change one date. Changing the grid's display city must preserve the chosen policy.

| Workflow | Successful action and evidence | Failure or control |
| --- | --- | --- |
| Compare cities | Search by place or zone, choose up to eight rows, set a display home, reorder and remove rows. Select a date and elapsed interval. Read the offset and local date at both ends in every row. | Label locations with their region and country so a short name resolves unambiguously. Unknown places never default to UTC. Reordering, switching home and changing 12/24 hour display preserve the selected instants. No business writes. |
| Plan the series | Preview one to eight weeks in a named zone at a fixed wall time, or every 168 hours from a chosen instant. Save a private draft. Resolve a repeated hour explicitly, move or skip a single date, then confirm the reviewed schedule. Return a versioned ID and show each local interval, exception and UTC instant. | A nonexistent local time has no instant. Require a replacement or skip. A repeated time shows both UTC options and needs a choice of offset or a skip. No silent correction. Block confirmation on unresolved or overlapping occurrences, an empty series or any conflict with a selected member's hard limits. |
| Recheck or withdraw | Reopen by ID, compare current limits with a confirmed version, then draft a revision. Confirm it to supersede the old version or discard the changes. Cancel a confirmed plan with a separate confirmation. Keep history readable. | A stale preview cannot replace a plan. External changes flag affected dates and leave stored instants intact. A cancelled series cannot be revised. Abandoning an edit leaves the confirmed plan in force. |
| Place one private hold, optionally | With explicit authority, the Agent takes one future occurrence from the current valid plan into the user's Calendar. Verify it in Calendar, move it or cancel it separately. | No Calendar access means no hold. An overlap or denied write leaves the plan intact. Editing or cancelling a plan never silently moves a Calendar event. |

**Reproducible example.** For 30 minutes at 09:00 in `America/New_York`, on 23 Oct, 30 Oct and 6 Nov 2026, London starts at 14:00, 13:00 and 14:00. Kolkata starts at 18:30, 18:30 and 19:30. Recur at 13:00 UTC instead and the last New York start becomes 08:00. The two policies first diverge on the third call.

## 3. Potential app connections

- **Internal personal apps (required):** [Calendar 1.3.0](../../examples/apps/calendar/tools.json) at `43bb3f3` for the optional single hold only. Use the same synthetic person and two separate App bindings. Check `calendar.freebusy`, then `calendar.create` with title, UTC start and end, supported IANA timezone, Calendar version and request ID. Verify ID, owner, sequence, both instants and status via `calendar.get`. For an authorized move, exclude that event in free/busy, then `calendar.update` its start and end in the same zone. For withdrawal use `calendar.cancel`. Check the new record each time. No automatic retries with a fresh ID. Demonstrate a New York hold after checking the pinned Calendar host and planner agree on the example dates. Report unsupported dates, conflicts and denied operations without claiming a hold. No invitation or recurrence support assumed.
- **Other apps and websites (required):** Use [IANA data](https://www.iana.org/time-zones) offline. The [proposal list](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/proposal-index/proposals/proposal-list.md) and PR search on 2026-12-28 showed nearby scheduling tools. [Doodle #179](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/179) collects votes and [Slotwell #469](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/469) manages booking pages. This planner checks an entire series against private constraints before either step. No dependency on either proposal.

### Integration details

- **Operations and access (required):** The business GUI and Agent MCP use the same reads (`hourfold.zones`, `hourfold.members`, `hourfold.compare`, `hourfold.preview`, `hourfold.list`, `hourfold.get`, `hourfold.recheck`) and writes (`hourfold.save_draft`, `hourfold.discard`, `hourfold.confirm`, `hourfold.cancel`). Only Infra has `env.load_seed`, `env.validate_bundle`, `env.apply_event`, `env.event_status`, `env.advance_time`, `env.snapshot` and `env.reset`. No reviewer console.
- **State and lifecycle (required):** Isolate each App, account and run. Seed zone rules, private members, availability, drafts and history. Confirm the exact series, choices, member revisions and exceptions reviewed. Recompute in the write. Require confirmation for replacement, discard and cancellation. Check `expected_version` and `request_id`. Reject changed reuse. Retry the same call after a lost reply to recover its original ID and version. On conflicts preserve input, reread both relevant records and ask again before writing. Join supplied calls, receipts and audit to versions before reset, counting a replay once. Reset restores the loaded seed and clock in a new epoch. No arbitrary restore or cross-App rollback.
- **Events and notifications (required):** One Infra event adds a local unavailable interval to a seeded member on one date. The scenario decides when. Reject nonexistent members, stale revisions or invalid ranges. Apply once by event ID and recompute conflicts on recheck, including drafts made during the run. Use `ctx.virtual_now` for the current date, write timestamps and checks on future holds. No automatic expiry. No Messaging sends or receives.
- **Shared data and dependencies (required):** `apps/hourfold/` 1.0.0 with a local registry, [runtime 1.6.0](../../runtime/README.md), Core API 1.2.0 and [Web Host](../../runtime/web/README.md), Node 18/22. Only the hold demo adds Calendar. It owns events and IDs. The trace links its event ID to the source version and week. Key members by stable person ID, places by IANA name and dates by series ID and original week index. Reject dangling references. One JSON seed under 1 MiB, full request under 2 MiB. No attachments, network calls or host clock dependence.

```json
{"event_id":"break1","at":"2026-10-20T12:00:00Z","operation":"hourfold.block_time","payload":{"member_id":"lon-desk","from_revision":1,"local_date":"2026-10-30","start":"13:00","end":"14:00"}}
```

In the example, the London member's new block affects only 30 Oct. If everyone's other limits permit, move that call to 10:00 New York. The London call starts at 14:00, exactly when the block ends. Checks use half-open intervals and cover every occupied minute, including overnight quiet hours, both copies of a repeated hour and calls crossing a date change.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| --- | --- | --- | ---: |
| Web / app construction | Build the location search, home control, date strip, clock grid and interval selection. Add the series editor, exceptions, conflict view and history. Use 15–180 elapsed minutes in 15-minute steps. | Redacted [reference](https://www.worldtimebuddy.com/) pairs at 1280 × 900 for lookup, date change and interval selection. Run the PALE layout comparison and retain the report and failures. Record keyboard, narrow layout, reload, back, invalid, denied, cancel and stale paths with browser actions and independent MCP readback. | 1.75 |
| Data and image collection | Pin [tzdata2026f](https://data.iana.org/time-zones/releases/tzdata2026f.tar.gz). Derive exact offset transitions with guard dates, location labels and region codes for all 418 [zone.tab](https://data.iana.org/time-zones/tzdb-2026f/zone.tab) entries. Use original local icons and country codes. No portraits or product photos needed. | Record hashes, access date, source mapping, generation commands and monthly coverage. Validate every transition immediately before and after against the compiled zone files. No sampling to infer transition times. | 0.75 |
| Synthetic data and assets | Three alternate team seeds plus a smoke fixture. Vary working windows, overnight limits and one-off blocks for 2–8 people. Include history at both ends of the window. Generate fictional names and work patterns from fixed scenario templates. | Reject ambiguous person IDs. Check both New York 01:30s on 1 Nov 2026 (05:30 and 06:30 UTC), the missing 02:30 on 8 Mar and the two Lord Howe 01:45s on 5 Apr, 30 minutes apart. | 0.5 |
| App integrations | Reproduce the optional hold from the confirmed GUI row with public Calendar tools. | Match the source version to destination UI and MCP readback. Replay lost acknowledgements and verify overlap, denial, edit and cancel with two clients. | 0.5 |
| Validation and reset | Run business tests, `app:verify`, independent MCP sessions and Playwright on the approved base and candidate. | Put commands, versions, hashes, traces, reset comparison, time-zone checks, data and layout reports in `apps/hourfold/evidence/README.md`. Reviewers judge usability and realism. | 1 |

**Coverage.** A 2026-12-28 probe of the pinned rules returned all 418 zones across 730 UTC days, or 305,140 derived zone-days. These are rule evaluations. The 24 monthly reports will separate source rules from synthetic account activity, including November 2026. Load the complete seed through `env.load_seed`, enumerate the catalog and compare GUI and MCP samples to the compiled data. Report gaps by month and source. Never substitute the host's offset for a missing zone. Support 2025-01-01 through 2026-12-31 UTC inclusive. Reject out-of-window intervals explicitly.

- **Milestones, owners and dependencies (required):** @infinityscroll owns all steps. After approval, pin rules and reference views, then build the comparison, draft, confirmation, reset and MCP tests. Submit runnable v1 and evidence by day 12. Finish the GUI comparisons, optional hold demo and validation by day 20. Prioritize the runnable core if review dates overlap.
- **Resources and total effort (required):** 4.5 person-days, about two for runnable v1. CPU laptop, Chrome and Playwright, less than 400 MiB working storage. No paid APIs, hosting or new platform features.
- **Scope boundary and open questions (required):** No polls, invites, external calendars or continuous synchronization. For series and conflict views without matching reference pages, request N/A with ordered browser evidence. Agree exceptions before scoring.
- **License and external dependencies (required):** MIT for new code, icons and fictional accounts. Use public-domain [IANA data](https://data.iana.org/time-zones/tzdb-2026f/LICENSE) with provenance. Keep raw reference captures local. No copied branding, website code or real calendars. Use `zic` and Python `zoneinfo` only for offline verification and generation.

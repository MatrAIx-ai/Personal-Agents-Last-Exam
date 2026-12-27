# Environment Track proposal

**PR title:** `[Environment Proposal] [Work & business] RelayDesk — Interpreter Assignment Platform`

## 1. App and domains

- **Authors / GitHub handles (required):** Jiahui Wang (@WWWjiahui)
- **Reference app or website / URL (required):** RelayDesk, an original synthetic interpreter portal. Workflow reference [Interpreter Intelligence](https://interpreterintelligence.zendesk.com/hc/en-us/articles/20037693492123-Interpreter-Portal-Update-Bulk-Accept-Decline-Jobs-and-Accept-Decline-Jobs-from-Calendar-View).
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

## 2. What you plan to build

**✍️ Your answer (required):** RelayDesk lets a freelance interpreter manage offers that can change after acceptance. A client can move a session, revise its subject or lose a second interpreter. The agent must be able to tell which terms the interpreter accepted and which commitments still stand.

An interpreter agrees to a one-hour consecutive product briefing. The agency later proposes a 90-minute simultaneous session with a new topic and a second interpreter. Declining that amendment leaves the original booking in force. Asking to be released also leaves it in force until the agency agrees. Another offer may expire in the meantime.

The App enforces agency rules such as language direction, credentials and overlapping hours. A personal promise to avoid certain clients belongs in a Task’s history. RelayDesk exposes the evidence and leaves that decision to the agent. Other tasks can use the same account to negotiate a change, recover from a partner withdrawal or reconcile a cancellation without any personal conflict.

[Slotwell #469](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/469) handles scheduling links. [Task #398](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/398) concerns a translator’s delivery estimate. Here, the central record is a versioned interpreting engagement with separate decisions by the interpreter and the agency. Neither PR is required.

## 3. Potential app connections

- **Internal personal apps (required):** None in v1. Offers, notices and the assignment calendar live in RelayDesk. A future Task could compare the roster with [Calendar 1.3.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/examples/apps/calendar/tools.json) or read private instructions in [Mail 1.3.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/examples/apps/mail/tools.json) through separate agent calls. No automatic sync or message delivery is promised.
- **Other apps and websites (required):** None. The reference product is used for design study only.

### Integration details

- **Operations and access (required):** One interpreter account per run. A browser UI and Agent MCP tools use the same business handlers. Proposed reads are `list_offers`, `get_engagement`, `list_roster`, `get_qualifications` and `list_notices`. Proposed writes are `accept_offer`, `decline_offer`, `respond_to_revision`, `request_partner` and `request_release`. Each write names one engagement and the version inspected. The UI shows the relevant time, terms and resulting commitment before confirmation. Infra alone loads, resets, snapshots, injects events and advances virtual time. Agents cannot change credentials, assign a partner or approve a release.
- **State and lifecycle (required):** Isolate state by run, App and bound account. Keep immutable terms revisions, accepted and proposed revision IDs, staffing status, release requests and a decision log. The default seed starts at `2026-11-01T00:00:00Z`. Reset restores the seed clock and records. Future events stay hidden until applied. Successful writes return a receipt with the affected ID, revision and effective state. Use Core request IDs, version checks and serialized writes. Return the original receipt for an identical retry without a second effect. Reject changed payloads under a reused ID and stale actions. After an uncertain response, re-read the decision log before retrying.
- **Events and notifications (required):** Through `env.apply_event`, Infra may issue or withdraw an offer, propose revised terms, change staffing, decide a release or cancel an engagement. For example, a staffing update for job J42, revision 3, changes partner status from confirmed to withdrawn. The same transaction adds an in-app notice referencing J42 and marks coverage incomplete. The accepted slot remains occupied. Deduplicate by event ID and reject out-of-order revisions. No external notifications. The Task supplies event timing.
- **Shared data and dependencies (required):** Join synthetic agency, client, interpreter, credential and engagement IDs within one account. Store UTC instants plus venue time zone, ordered language pair, mode, topic, quoted fee in integer minor units and currency. Use JSON and original text only. The package runs independently with the public [runtime](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/main/runtime) 1.6.0, Core API 1.2.0 and contribution revision 0.4.0. Pin commits and hashes at delivery. No external service, credentials, hosted assets or other App required.

#### Decisions that change the roster

| Action or event | Rule and visible outcome |
| --- | --- |
| Accept or decline an offer | Answer an open offer strictly before both its response deadline and its start. Acceptance checks credentials through the job end, ordered language pair, required staffing and confirmed intervals. Adjacent intervals are allowed. Decline closes only this offer. |
| Respond to new terms | Show both versions. Respond strictly before the earliest of the response deadline, booked start and proposed start. Repeat all offer checks against the proposed terms, excluding the slot being replaced from collision checks. Apply all new terms atomically. Rejection or expiry preserves the old booking. |
| Request a partner | Allow one pending replacement request per accepted, understaffed revision before its start. A request alone does not fill a seat. Only a matching agency event can confirm it. A withdrawal on a booked job creates a staffing warning and keeps the original commitment visible. |
| Request release | Pending or denied release retains the slot. Approval or agency cancellation frees it and closes outstanding requests and amendments. Reject late decisions against closed jobs. |

#### When a seat is missing before acceptance

Only the agency supplies initial staffing for an open offer or proposed amendment. The interpreter can wait or decline. A short-handed revision cannot be accepted and reserves no new time. An existing booking keeps its own staffing and slot. A staffing event must identify the engagement and terms revision. Confirmation updates coverage, increments the engagement version and adds a notice without accepting the terms. Refresh `get_engagement` to see the new version, cutoff and any remaining blockers. Reject late updates to expired, declined or superseded terms. After acceptance, use the booked-job rules below.

In one existing browser and MCP replay, offer J17 for 14:00–15:30 UTC on November 10, 2026 with a 12:00 UTC deadline that day. At 11:58, acceptance fails for missing coverage. In one branch the agency confirms at 11:59. A stale click fails, then a refreshed acceptance before noon books exactly one slot. Replay from reset with confirmation at 12:00 instead. Both confirmation and acceptance fail, the offer reads expired and the roster stays empty. Repeat the cutoff check for an amendment with an earlier proposed start and verify the old slot survives.

#### When staffing changes during a release request

Take J42, a confirmed two-person assignment from 14:00 to 15:30 UTC. At 12:00 the other interpreter withdraws. The interpreter can request a replacement and release in either order. These requests have separate IDs tied to the accepted terms revision. A replacement fills the gap but leaves the release request pending. A denied release leaves staffing unchanged. Approval closes both requests and frees the slot, even if the partner was already replaced. A subsequent confirmation for a closed request must leave the roster unchanged.

While either request on the accepted revision is pending, block acceptance of a new terms revision until the agency resolves the request. Permit declining the amendment. The agency may still cancel the engagement. When the accepted start time arrives, freeze outstanding amendments and requests. An understaffed job displays **coverage failed** and stays reserved to its original end unless the agency cancels it. Never infer that the interpreter worked alone. A staffed job displays **scheduled interval**. Both become historical at the end, with their staffing outcome preserved. These are fictional booking rules. Compute cutoffs on the shared clock and reject decisions at or after the start, even if no intervening read occurred.

Test both orderings of release approval and replacement, cancellation with two open requests, denial followed by replacement, and an unresolved gap at 13:59, 14:00 and 15:30. Check receipts, pending IDs, notices and occupancy through both interfaces. A blocked request may produce an audit entry but no second business effect.

Read effective expiry from virtual time, including equality at the deadline. Reads never mutate state. Return a reason and current terms for blocked actions. Preserve declined, expired and superseded records for inspection.

#### Workflow checks

Replay these cases through the GUI and MCP from identical seeds within the test counts below. Compare the resulting records.

| GUI | Agent tools | Check |
| --- | --- | --- |
| Offer inbox | `list_offers`, `get_engagement`, `get_qualifications`, `accept_offer`, `decline_offer` | RL1 Replay J17 above. Compare the receipt or cutoff error and roster occupancy after each branch. |
| Terms comparison | `respond_to_revision`, `get_engagement` | RL2 Decline a longer session. Verify the accepted revision and occupied interval are unchanged. |
| Roster and notices | `list_roster`, `request_partner`, `request_release`, `list_notices` | RL3 Approve release on J42 before replacement. Verify the slot is free and late confirmation cannot restore it. |

The [UNFCCC participant guide](https://unfccc.int/cop31/ifp) lists Antalya and 9–20 November 2026. Store those facts with the source URL. Label the time zone as derived and all J17 hours, language pairs, fees and staffing as fictional. The calendar provides no evidence of bookings.

Use local scripted MCP replays for this budget. Record any later paid Agent runs separately.

## 4. Construction plan and effort

#### How the fixtures will be grounded

The data should exercise decisions a real interpreter faces. The proposed counts below are coverage targets for testing. They do not estimate market frequencies.

| Evidence | What it informs | Check before delivery |
| --- | --- | --- |
| [Interpreter Intelligence portal guide](https://interpreterintelligence.zendesk.com/hc/en-us/articles/12922582860955-Interpreter-Portal-Desktop-Site-Mobile-App) | Compare visible offer details, job actions and calendar entries. Amendment and release rules are RelayDesk designs. | Map each screen and action to a public reference or mark it synthetic. Preserve access date and captioned comparisons. |
| [ATA remote interpreting position paper](https://www.atanet.org/advocacy-outreach/ata-position-paper-on-remote-interpreting/) | For the standard fixture profile, require two interpreters for simultaneous work or consecutive work over 60 minutes. Limit generated sessions to 30–120 minutes. | Check consecutive jobs at 60 and 61 minutes. Generate both staffed and short-handed cases. Preserve the required headcount when a partner leaves. |
| [ALC industry survey, p. 73](https://assets.ctfassets.net/e4gjw6cmthxq/6xpcRXXecCwdZ5B7be3aVH/cfae4f7061d0033a8384a252927ac63e/2023_ALC_Industry_Survey__1_.pdf#page=73) | A historical reference for variation in company hourly rates for remote simultaneous work. The survey cannot establish an individual interpreter’s 2026 pay. | Publish a synthetic fee schedule per agency and mode, including currency, time unit, minimum billable duration and rounding. Recompute each quote from its schedule. Document any exceptions. |
| Public conference calendars below | Ground dates, venue zones and clusters of activity only. No real conference is claimed to have hired a fixture interpreter. | Retain a separate source table. Join each calendar-derived window to a source ID and label every assignment synthetic. |

Generate a seeded mix of ordinary offers and amendments. Keep forced edge cases in a separately labeled stress set. Publish monthly counts by mode, duration band, staffing requirement, outcome and client, plus the distribution of fees and hours per profile. Inspect one offer per month and all failed consistency checks. Report both coverage gaps and any manual corrections. If only the date of an event can be verified, mark its hours and language choices synthetic.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Build an offer inbox, terms comparison, roster and notices with shared detail and confirmation views. Reuse the repository Host and Core conventions. Compare the public Interpreter Intelligence offer and calendar illustrations with our inbox and roster. | Capture reference URLs, access dates and permitted screenshots. Pair implemented captures by viewport, browser, commit and fixture. Record ordered accept, stale revision, collision, withdrawal and release sequences. Verify reload and matching MCP state after each. Document original amendment UI separately. | 3 |
| Data and image collection | Manually extract public event dates and venue time zones from the [UNFCCC COP31 information page](https://unfccc.int/cop31/ifp) and the [UN meetings calendar](https://www.un.org/en/ga/meetings/). Target 12 public calendar entries with a November 2026 anchor. No job-board scraping, profiles or product imagery in fixtures. | Store source URLs, access dates, hashes, represented dates and reuse notes. Verify each retained fact against its source. Use links for restricted reference art. No runtime images to fetch. | 1 |
| Synthetic data and assets | Generate about 480 offers across 24 months, 16 clients, four agencies and three interpreter profiles, one bound per scenario. Cover 2025-01-01 through 2026-12-31. Anchor one demand period to the public November 9–20, 2026 conference dates. Invent all assignments, prices, qualifications, staffing and decisions. | Separate source facts from synthetic records, including future dates. Report monthly counts, gaps, unique local dates per source and globally, generator seed and hashes. Check timezone transitions, valid references, chronological responses and plausible workloads. Keep a separate eight-job smoke fixture. | 2 |
| App integrations | Wire both surfaces to Core and local notices. No cross-App integration in v1. Exercise real Infra load, event, snapshot and reset calls. | Demonstrate with a bound account, exact job revisions, receipts and resulting roster. Show a repeated event, a rejected stale write and a pending request followed by an agency decision. | 1 |
| Validation and reset | Target 30 business tests, 10 runtime scenarios and five browser sequences. Exercise both orders of competing writes, cross-account denial, credential expiry, back-to-back slots and reset after an amendment. | Run standalone tests, repository verification and browser replay on a fresh checkout. Compare normalized snapshot hashes before and after reset, load the full dataset and retrieve boundary records. Publish commands, versions, run logs, history counts and an evidence index. Ask a second person to reproduce the critical path. | 2 |

- **Milestones, owners and dependencies (required):** Jiahui Wang owns all work. Days 1–2 after plan approval cover state contracts, source checks and fixtures. Days 3–6 cover business tools and UI. Days 7–9 cover events, history and validation. Target a runnable v1 in the same PR by day 10, with four calendar days of margin before the 14-day deadline. Independent review may follow. No upstream proposal blocks delivery.
- **Resources and total effort (required):** 9 person-days over approximately 10 calendar days. Local Node.js 22, Chromium, CPU only, under 1 GB of planned fixture and evidence storage. Estimated collection, generation and API cost $0.
- **Scope boundary and open questions (required):** Remote spoken-language assignments only. Exclude payroll, actual interpreting, travel, live agency messaging, batch acceptance and multi-user login. Before freezing the schema, verify the reference screenshots are publicly accessible and agree with reviewers on any restricted screenshot substitutions. Agency rules are fictional and documented per fixture.
- **License and external dependencies (required):** Original code, synthetic fixtures and UI assets under the repository’s MIT license. Retain attribution and source terms for public calendar facts. No copied branding, private portal data or third-party images redistributed. No live dependency at runtime.

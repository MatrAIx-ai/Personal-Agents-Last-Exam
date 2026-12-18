# Environment Track proposal

**PR title:** [Environment Proposal] [Weather & outdoors + Media & entertainment] Moonframe — Astronomy & Stargazing Planner

## 1. App and domains

- **Authors / GitHub handles (required):** Jiahui Wang (@WWWjiahui)
- **Reference app or website / URL (required):** Moonframe is a fictional observing planner. [PhotoPills moonrise planning](https://www.photopills.com/articles/how-find-moonrises-and-moonsets) provides a workflow reference for viewpoint, subject bearing and time selection.
- **Primary domain (required):** Weather & outdoors
- **Secondary domains (optional):** Media & entertainment

## 2. What you plan to build

**✍️ Your answer (required):** A photographer saves a plan to frame a rising Moon beside a tower. The usual viewpoint closes for maintenance. A second site is open on the same evening, but the Moon has already passed the tower’s bearing by the time it clears the ridge there. Can an assistant find the next viable interval and update just that plan?

Moonframe supports two goals that can favor opposite nights. A photographer looks for a bright Moon within a bearing and elevation band. A stargazer asks for an uninterrupted dark interval with the Moon below the horizon. Both use the same sky records. The App returns all qualifying intervals and the constraints behind each exclusion. The Task supplies personal priorities.

[Rainshadow #123](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/123) and [Gustline #126](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/126) cover weather. [Datumline #472](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/472) calculates coastal windows. Moonframe adds viewpoint-specific geometry, local horizons and revision of saved observing plans.

## 3. Potential app connections

- **Internal personal apps (required):** None required or delivered in v1. A future Task could compare returned UTC intervals with Calendar 1.3.0 using separate agent calls. No calendar sync.
- **Other apps and websites (required):** None at runtime. Source collection and compilation happen offline before packaging.

### Integration details

- **Operations and access (required):** Agent and UI users can list_sites, get_site, inspect_sky, find_windows, save_plan, get_plan, list_plans, revise_plan and cancel_plan. A read returns interval bounds, local offset, site revision, matching samples and exclusion reasons. An agent may change its own plans only. It cannot edit ephemerides or reopen a site.
- **State and lifecycle (required):** Separate immutable sky samples from versioned site access and plan history. A saved plan stores goal parameters, site and interval, with the input revision used. A closure marks an affected plan for review and retains the old interval. A failed replacement leaves the prior plan intact. Cancellation preserves the audit trail. Bind each run to one synthetic account. UI and MCP share business handlers. Core serializes writes. Require expected versions and request IDs. Return object IDs and committed versions, replay identical retries without a second effect, reject stale writes and changed payloads under a reused ID. After an uncertain response, read the current record and reconcile before retrying.
- **Events and notifications (required):** Infra can issue, amend or withdraw a time-bounded closure. For example, event C17 closes site V2 from 20:00 to 22:00 local on November 18. Only overlapping plans get an in-app notice. Reopening clears the access conflict but never restores a cancelled plan. Reject obsolete revisions. The Task chooses notification time. No email or push service.
- **Shared data and dependencies (required):** Site ID, WGS84 coordinates, IANA zone, horizon mask, subject bearing, goal ID, plan ID and UTC sample keys. Local JSON, compact numeric arrays and original browser-rendered SVG diagrams. Package under apps/moonframe/. Pin [public runtime 1.6.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/main/runtime), Core API 1.2.0, contribution format 0.4.0 and source digests. Infra alone calls env.load_seed, env.apply_event, env.advance_time, env.snapshot and env.reset. Reset restores the bound seed and clock. The App runs standalone on Node.js 22 with this runtime.

#### Workflow checks

Replay these cases through the GUI and MCP from identical seeds within the test counts below. Compare the resulting records.

| GUI | Agent tools | Check |
| --- | --- | --- |
| Site and sky | `list_sites`, `get_site`, `inspect_sky` | MF1 Inspect a Moon at 1° against a 359° target. Check that the displayed separation is 2°. |
| Window results | `find_windows`, `save_plan` | MF2 Close a site between search and save. Verify that saving an overlapping interval fails and no plan is created. |
| Saved plans | `list_plans`, `get_plan`, `revise_plan`, `cancel_plan` | MF3 Reject a conflicting edit, read back the original interval, then cancel. Reopening the site must leave the plan cancelled. |

The [USNO phase table](https://aa.usno.navy.mil/calculated/moon/phases?year=2026) gives full Moon on 2026-11-24 at 14:53 UT. Include that date in the November sample for one site. Use the phase as a calendar cross-check only. Check local rise and set separately using that site’s coordinates.

## 4. Construction plan and effort

### Data boundaries and reproducible checks

Use six US geographic anchors across three IANA zones. The proposed pairs are Point Reyes and Joshua Tree (America/Los_Angeles), Rocky Mountain and Great Sand Dunes (America/Denver), Acadia and Shenandoah (America/New_York). Select one named point per anchor from the [USGS geographic names dataset](https://www.usgs.gov/us-board-on-geographic-names/download-gnis-data). Publish feature IDs, coordinates, time zone assignments and source dates. An anchor locates the calculation. The fictional viewpoints, access rules and skyline profiles are not visitor guidance.

For each point choose four reference dates, one in each calendar half-year of 2025–2026. Include November 2026 at all six sites and distribute the remaining dates across lunar phases and clock transitions. Store the USNO query parameters, time conversion and reference output hash. USNO event predictions check the computed tables independently. Neither source measures actual visibility. Resolve discrepancies before freezing the tables or label the affected intervals unavailable.

A full two-year UTC grid has 3,153,600 site samples before boundary padding. Partition compressed, fixed-width numeric records by site and UTC month with a manifest of units, bounds, offsets and checksums. Stream one partition at a time and carry the last open interval across a boundary. Default responses contain up to 20 candidate windows with endpoint evidence and an opaque continuation cursor. Bound detailed inspection to one local night. Compare a paginated search with an unpartitioned reference across a month boundary. Record measured disk usage and peak memory in the pilot.

For GUI evidence, map point selection, bearing and plan recall to the public PhotoPills guide. Demonstrate the custom closure, edit and cancellation paths with original UI captures and MCP receipts. Record gaps in public screenshots and agree on alternatives with reviewers before the evidence freeze.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | ---: |
| Web / app construction | Build site comparison, sky profile, window results and saved plans. Demonstrate a cross-midnight search, blocked sightline, closure-driven edit and cancellation. | Pair permitted reference captures with original UI screenshots. Record URL, access date, viewport, browser, commit and fixture. Show ordered start, action, result and failure sequences in a real browser. Compare post-reload state against MCP. | 3 |
| Data and image collection | For six fixed US viewpoints in three time zones, compute Sun and Moon positions and illumination for every night in 2025–2026 with pinned [Skyfield](https://rhodesmill.org/skyfield/positions.html) and a JPL ephemeris covering the window. Collect dated [USNO](https://aa.usno.navy.mil/data/api.html) reference events for 24 site-days, including November 2026. | Pair coordinates and definitions before comparing. Investigate rise/set differences over five minutes for unobstructed standard horizons. Record null events and refraction settings. Never treat predictions as observations. Record source, collection time, effective date, terms, source revision and hashes. No copied UI assets. | 1.5 |
| Synthetic data and assets | Cover 2025-01-01 through 2026-12-31 inclusive, plus boundary padding. Generate 72 personal plans and 36 access changes, including updates and cancellations. Invent site names, access hours, local obstructions and user preferences. | Keep the smoke seed separate. Report monthly counts and gaps, earliest and latest dates, per-source and globally deduplicated local dates, generator version and seed. Label observed, calculated and synthetic fields separately. | 1.5 |
| App integrations | No external integrations. Exercise the real Core loader, Agent MCP connection, browser and Infra event path against the same account. | Capture a before/after snapshot, IDs, receipt and resulting business state. Replay a duplicate event, wrong-account action and stale write. Confirm a rejected write leaves business state unchanged. | 1 |
| Validation and reset | Target 24 business tests, eight runtime cases and four browser paths. Include azimuth wrap, DST folds, an interval spanning midnight, missing data, full closure and rollback on conflict. | Run standalone tests and npm run app:verify -- --app apps/moonframe --output .artifacts/moonframe.json. Load the full history, retrieve boundary records, reset and compare normalized state hashes. Publish exact commands, version locks, browser sequences, agent trial traces and a fresh-checkout reproduction in one evidence index. | 2 |

### What a visible window means

Use two-minute UTC samples and a versioned calculation recipe. For a lunar composition, compare the shortest circular distance to the subject bearing with a user tolerance, check the requested altitude band, minimum illumination and the local obstruction height at that bearing. A target at 359° and a Moon at 1° differ by 2°. For dark-sky mode require solar altitude at or below −18° and lunar center below the geometric horizon. Intersect both modes with the site’s published access intervals.

Require consecutive passing samples whose first and last times span at least the requested duration. Return those sample endpoints and the grid resolution. Split on missing samples or any known access closure between samples. Never round a short window up to the minimum. Use offsets on both endpoints and group overnight results by the local evening date. Recheck the full interval at save and revision time.

Sky positions for future dates are predictable. Future closure notices are private until their issue time. Start the evaluation seed at 2026-11-01T00:00:00Z, replay later notices through Infra, and compare snapshots just before and after release. The archive spans two years independently of that cutoff.

- **Milestones, owners and dependencies (required):** Jiahui Wang owns source checks and contracts on days 1–2, business handlers and UI on days 3–6, history loading and tests on days 7–9, and evidence by day 11 after plan approval. Submit runnable v1 in this PR within 14 calendar days. Seek independent reproduction. No pending PR dependency.
- **Resources and total effort (required):** 9 person-days over about 11 calendar days. Local CPU, Node.js 22, Chromium and an offline Python build with pinned numerical dependencies. Budget 2 GB scratch and target under 250 MB of compressed runtime tables. No paid data or generation planned. Allow up to $30 for optional agent smoke trials, subject to endpoint pricing.
- **Scope boundary and open questions (required):** Six curated viewpoints and two goal types. The planner reports coarse geometric opportunities only. Report a single-sample alignment as a point, never a continuous window. Do not promise exact framing, sub-grid timing or visibility between samples. A finer search is outside v1. Exclude clouds, live maps, road conditions, telescope control and bookings. Freeze the grid and comparison convention after a two-site pilot. If a reference event is unavailable, substitute another documented site-day with the same seasonal coverage.
- **License and external dependencies (required):** Original code, artwork and synthetic fixtures under the repository MIT license. Preserve upstream notices and source-specific terms. Exclude material without confirmed redistribution rights. Keep third-party ephemeris binaries and reference screenshots out of the App. Distribute cleared derived tables, original horizon masks and generation recipes. No hosted dependency, external login or live network call at evaluation time.

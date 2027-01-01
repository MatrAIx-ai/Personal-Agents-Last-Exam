# Environment Track proposal

## 1. App and domains

- **Authors / GitHub handles (required):** @FanFan2021. Implementation and evidence were developed with AI coding assistance; the author owns review, provenance and maintenance.
- **Reference app or website / URL (required):** Uber — https://www.uber.com/
- **Primary domain (required):** Travel & commuting
- **Secondary domains (optional):** None

## 2. What you plan to build

**✍️ Your answer (required):** A runnable Uber-based TravelBench passenger simulation with shared web and MCP state: select pickup/dropoff, compare UberX/Comfort/UberXL/Black, enforce passenger count, fare budget, supported product preference and estimated arrival deadline, request immediate or reserved rides for yourself or a guest, track dispatch, cancel with explicit fee consent, handle driver cancellation and no-supply retry, and query trip history/receipts. Dispatch, prices and payments are deterministic simulations; there is no production Uber integration.

The 0.8.0 implementation expands [the service areas](../../apps/uber/data/cities/README.md) to ten bounded pilots. Chicago, New York, Los Angeles, San Francisco and Seattle are joined by Boston, Washington DC, Miami, Dallas and Atlanta. The offline runtime has 614 provisional places and 37,244 directed road routes. Each city has 336 synthetic trips and 312 receipts across all 24 months of 2025–2026. Infra imports and resets these records. The rider can query them from the GUI and Agent MCP.

**Approved scope.** On January 1, 2027 (UTC), @Chenngzz [approved the complete ten-city plan](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/476#issuecomment-8273578889) at [`b095b87`](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/b095b87c82d610e66d340718df225cf37ebb20b2/proposals/environment/uber.md). All locations retain `source_bookable=false` and a provisional simulation label. No entrance or stopping permission is inferred from a route.

## 3. Potential app connections

- **Internal personal apps (required):** None in v1. Calendar planning, contacts and Mail receipt delivery are future extensions and are not claimed as delivered.
- **Other apps and websites (required):** No live dependency at runtime. Public Uber documentation supplies product references; OSM and pinned OSRM supply frozen geography and routing. No real account, payment provider or driver service is required.

### Integration details

- **Operations and access (required):** Rider web controls and MCP tools share the same validated quote/order/cancellation/history/receipt handlers. Setup, seeds, reset, snapshots, supply and driver-event injection are Infra-only. Backend checks prevent agent or browser callers from invoking administration. Public Core API 1.2.0 / runtime 1.6.0 is pinned to baseline `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca` for reproduction.
- **State and lifecycle (required):** Quotes expire after 180 virtual seconds; accepted fares are fixed. Capacity, budget, product preference and estimated arrival are enforced server-side; arrival feasibility is rechecked at confirmation. One unfinished order per bound account includes guest/reserved rides. Product requirements and guest/pickup details persist through receipts. Idempotent retries and version checks prevent duplicate or stale effects. Reset restores the declared initial fixture and virtual time.
- **Events and notifications (required):** Infra controls matching, approach, arrival, trip start/completion, no-supply and driver cancellation. Driver cancellation before trip start creates an uncharged terminal receipt; a rider explicitly requests a new quote to retry. Automatic rematching and no-show charges are not implemented. Reserved rides dispatch no earlier than the configured threshold. The demonstration driver advances virtual time automatically; it is not a wall-clock scheduler. No SMS/email is sent.
  - **Prewritten ride events.** Each Infra-only `uber.ride.transition` payload specifies exactly one target, either an explicit `trip_id` or `"selector": "current_unfinished"`. At execution, inside the transaction, the selector resolves the bound account's sole scheduled, requested, matched, arriving, arrived or in-progress ride, including guest rides. It never infers an ID from history length. An explicit ID always targets that exact ride. Existing timing and transition checks apply to both forms.
  - **No match and replay.** With no unfinished ride, reject the event with `no_unfinished_trip` and leave the clock, version, trips and receipts unchanged. Never queue it for a future booking. Reject ambiguous matches. Replaying an already applied event ID cannot apply that transition to a replacement ride.
- **Shared data and dependencies (required):** Versioned OSM routes and synthetic account-owned business records. Runtime is offline; raw geography rebuilding is a separate documented build process. The [dated place and road index](../../apps/uber/data/history/reference-anchors.json) records the public OSM inputs. Synthetic private trips protect privacy and support deterministic replay. Sign-in-only views are N/A for layout evaluation because they require an account or real ride. Help pages support manual checks only.

## 4. Construction plan and effort

**✍️ Work breakdown (required):** The estimates below describe the effort to build and review the approved ten-city scope. The [v1 delivery guide](../../apps/uber/V1_DELIVERY.md) maps the implementation to the checks below.

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Ten-city rider UI and MCP, four products, constraints, immediate/reserved guest/self rides, cancellation and receipts | Persisted state, backend failure semantics, actual browser controls, shared MCP reads and public runtime verification | 3–5 |
| Data and image collection | 614 provisional places, 37,244 frozen routes, ten local USGS maps and four licensed vehicle photos | Check georeferencing, credits, route integrity and provisional labels | 2–3 |
| Synthetic data and assets | Ten deterministic histories, 336 trips per city over 2025–2026 | Monthly coverage, reproducible generator/import/reset, source/artifact hashes; dated public geography distinguished from synthetic trips | 1–2 |
| App integrations | None in v1 | Standalone public runtime operation; no claimed Calendar/Mail/Contacts connection | 0 |
| Validation and reset | Existing four-scenario city matrix plus reservations/guests, constraints, driver cancellation/retry, permissions and stale/duplicate actions | Fresh dependency installation and independently exported base verifier, ordered captures and records, exact source hashes and PR CI | 2–3 |
| Acceptance for prewritten events | Author the entire sequence before booking, using only `current_unfinished`. Book A, match it, let the driver cancel, check no match, then book B. Replay A's cancellation event and send fresh match, approach, arrival, start and completion events. | A remains driver-cancelled with one zero-charge receipt. The rejected event leaves business data, time and version unchanged. The audit log records the rejection. The replay leaves B untouched. Only B completes and is charged exactly once. Repeat after reset. | Included in validation |

- **Milestones, owners and dependencies (required):** @FanFan2021 owns code, data and evidence. The first runnable version is due by 2027-01-15 05:02:57 UTC. PR #476 tracks delivery by commit SHA and evidence URL. The author will address review findings before maintainer acceptance. No dependency on another Environment PR.
- **Resources and total effort (required):** 8–13 person-days estimated equivalent work; review turnaround is external. Local Node/Python, Playwright Chromium, Git, npm and frozen OSM/OSRM artifacts; no paid map API or live payment service. Runnable package is roughly 155 MiB before Git compression; one trimmed review run is separate. Fresh-cache verification uses temporary disk and network for dependency/browser installation. Exact tested versions and source hashes are in the evidence index.
- **Scope boundary and open questions (required):** Included: ten bounded city pilots, four products, supported constraints, self/guest immediate/reserved rides, rider/driver cancellation, no-supply retry, synthetic 2025–2026 history. Excluded: arbitrary addresses, airports/intercity routing, Uber Eats, driver UI, production dispatch/payment/SMS, flight tracking, concurrent reservations, automatic rematching, live traffic, real fare calibration, accessibility/quiet-mode preferences and confirmed-booking edits. Arrival is an estimate, not a guarantee after later events. [Curbline #169](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/169) also covers reservations, with scheduled airport and flight-linked workflows. Uber adds immediate street pickups, driver cancellation, explicit rebooking with prewritten events, no-supply retry, and consistent rider constraints across bounded city pilots.
- **License and external dependencies (required):** MIT code, ODbL geography, USGS Topo exports, Commons photos under CC BY-SA 3.0 or 4.0. [Credits and licences](../../apps/uber/gui/credits.txt). Original Uber screenshots are separate reference material.

See the [v1 delivery guide](../../apps/uber/V1_DELIVERY.md), [App README](../../apps/uber/README.md), [evidence index](../../apps/uber/evidence/README.md) and [responses to reviewer feedback](../../apps/uber/evidence/REVIEW_REQUESTS.md).

# Environment Track proposal

## 1. App and domains

- **Authors / GitHub handles (required):** @FanFan2021. Implementation and evidence were developed with AI coding assistance; the author owns review, provenance and maintenance.
- **Reference app or website / URL (required):** Uber — https://www.uber.com/
- **Primary domain (required):** Travel & commuting
- **Secondary domains (optional):** None

## 2. What you plan to build

**✍️ Your answer (required):** A runnable Uber-based TravelBench passenger simulation with shared web and MCP state: select pickup/dropoff, compare UberX/Comfort/UberXL/Black, enforce passenger count, fare budget, supported product preference and estimated arrival deadline, request immediate or reserved rides for yourself or a guest, track dispatch, cancel with explicit fee consent, handle driver cancellation and no-supply retry, and query trip history/receipts. Dispatch, prices and payments are deterministic simulations; there is no production Uber integration.

The current review candidate is App 0.7.0 under `apps/uber/`, supporting five bounded pilots: Chicago (68 places), New York (55), Los Angeles (57), San Francisco (59), Seattle (57). There are 296 active places and 17,332 frozen directed road routes. Each city has 336 synthetic historical trips, 336 quotes and 312 receipts across all 24 months of 2025–2026. Seeds load through Infra, reset reproducibly and are accessible through the rider GUI and Agent MCP.

**Scope change requiring design review:** the original PR proposed one Chicago on-demand pilot. Five cities, reservations and guest rides were subsequently requested by the author. This revision records that expansion and asks the reviewer to approve the updated scope; no prior plan approval has been found. Entrances and curb legality are not established for all endpoints: they are explicitly provisional, `source_bookable=false`, enabled only for offline simulation. Acceptance of this provisional endpoint scope is requested, not assumed. The complete [scope comparison](../../apps/uber/evidence/SCOPE.md) preserves original commitments and outstanding evidence decisions.

## 3. Potential app connections

- **Internal personal apps (required):** None in v1. Calendar planning, contacts and Mail receipt delivery are future extensions and are not claimed as delivered.
- **Other apps and websites (required):** No live dependency at runtime. Public Uber documentation supplies product references; OSM and pinned OSRM supply frozen geography and routing. No real account, payment provider or driver service is required.

### Integration details

- **Operations and access (required):** Rider web controls and MCP tools share the same validated quote/order/cancellation/history/receipt handlers. Setup, seeds, reset, snapshots, supply and driver-event injection are Infra-only. Backend checks prevent agent or browser callers from invoking administration. Public Core API 1.2.0 / runtime 1.6.0 is pinned to baseline `40393ae0b3678ed39435542f184b6b4c48c08ea4` for reproduction.
- **State and lifecycle (required):** Quotes expire after 180 virtual seconds; accepted fares are fixed. Capacity, budget, product preference and estimated arrival are enforced server-side; arrival feasibility is rechecked at confirmation. One unfinished order per bound account includes guest/reserved rides. Product requirements and guest/pickup details persist through receipts. Idempotent retries and version checks prevent duplicate or stale effects. Reset restores the declared initial fixture and virtual time.
- **Events and notifications (required):** Infra controls matching, approach, arrival, trip start/completion, no-supply and driver cancellation. Driver cancellation before trip start creates an uncharged terminal receipt; a rider explicitly requests a new quote to retry. Automatic rematching and no-show charges are not implemented. Reserved rides dispatch no earlier than the configured threshold. The demonstration driver advances virtual time automatically; it is not a wall-clock scheduler. No SMS/email is sent.
- **Shared data and dependencies (required):** Versioned OSM routes and synthetic account-owned business records. Runtime is offline; raw geography rebuilding is a separate documented build process. Code/local illustrations are MIT; OSM-derived geography is ODbL with attribution. Original reference material remains separately attributed review evidence, not licensed runtime artwork.

## 4. Construction plan and effort

**✍️ Work breakdown (required):** These are planning estimates for equivalent construction/review work, not retrospective labor measurements. The implementation candidate already exists; reviewer decisions and any required evidence substitutions remain open.

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Five-city rider UI and MCP, four products, constraints, immediate/reserved guest/self rides, cancellation and receipts | Persisted state, backend failure semantics, actual browser controls, shared MCP reads and public runtime verification | 3–5 |
| Data and image collection | 296 provisional places, 17,332 frozen routes, public source/date references and original screenshots | Geographic/provenance manifests, route checks, per-point unresolved curb inventory; public-reference alternatives submitted for review | 2–3 |
| Synthetic data and assets | Five deterministic histories, 336 trips per city over 2025–2026 | Monthly coverage, reproducible generator/import/reset, source/artifact hashes; November 2026 public context distinguished from synthetic trips | 1–2 |
| App integrations | None in v1 | Standalone public runtime operation; no claimed Calendar/Mail/Contacts connection | 0 |
| Validation and reset | Existing four-scenario city matrix plus reservations/guests, constraints, driver cancellation/retry, permissions and stale/duplicate actions | Fresh dependency installation and independently exported base verifier, ordered captures and records, exact source hashes and PR CI | 2–3 |

- **Milestones, owners and dependencies (required):** @FanFan2021 owns code, data and evidence. Sequence: revise proposal/scope; submit the existing candidate and supporting evidence for design discussion; obtain reviewer plan approval; record lifecycle submission for the approved exact commit; resolve review findings; obtain non-author maintainer acceptance. No dependency on another Environment PR. The repository's 14-calendar-day v1 clock starts at first plan approval; no approval date or due date is invented here.
- **Resources and total effort (required):** 8–13 person-days estimated equivalent work; review turnaround is external. Local Node/Python, Playwright Chromium, Git, npm and frozen OSM/OSRM artifacts; no paid map API or live payment service. Runnable package is roughly 70 MB before Git compression; accumulated review evidence is separate and larger. Fresh-cache verification uses temporary disk and network for dependency/browser installation. Exact tested versions and source hashes are in the evidence index.
- **Scope boundary and open questions (required):** Included: five bounded city pilots, four products, supported constraints, self/guest immediate/reserved rides, rider/driver cancellation, no-supply retry, synthetic 2025–2026 history. Excluded: arbitrary addresses, airports/intercity routing, Uber Eats, driver UI, production dispatch/payment/SMS, flight tracking, concurrent reservations, automatic rematching, live traffic, real fare calibration, accessibility/quiet-mode preferences and confirmed-booking edits. Arrival is an estimate, not a guarantee after later events. Three review decisions remain: accept provisional simulation endpoints or require verified replacements; accept documented public references for inaccessible authenticated pages or specify more captures; accept the limited dated product-context anchor and synthetic history or require additional historical calibration. Related [Curbline #169](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/169) covers scheduled/flight-linked airport workflows; this expanded pilot overlaps reservations but excludes airports and flight tracking.
- **License and external dependencies (required):** MIT code, ODbL OSM attribution, separately documented original-source rights. No claim that Uber screenshots or branding are MIT. Human provenance, realism and final acceptance remain pending.

Implementation: [App README](../../apps/uber/README.md). Review entry point: [evidence index](../../apps/uber/evidence/README.md). Exact pending decisions: [review requests](../../apps/uber/evidence/REVIEW_REQUESTS.md).

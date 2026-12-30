# Environment Track proposal

**PR title format:** `[Environment Proposal] [Weather & outdoors + Travel & commuting] National Park Service (ParkPulse)`

## 1. App and domains

- **Authors / GitHub handles (required):** @Aria068
- **Reference app or website / URL (required):** National Park Service (`https://www.nps.gov/`, API `https://developer.nps.gov/api/v1/`)
- **Primary domain (required):** Weather & outdoors
- **Secondary domains (optional):** Travel & commuting

## 2. What you plan to build

**✍️ Your answer (required):** **ParkPulse** (`apps/parkpulse`, `app_id: "parkpulse"`) is an independently branded, locally hosted simulation mirroring the public National Park Service park-directory (`nps.gov/findapark/`), conditions/alerts (`nps.gov/<parkCode>/planyourvisit/conditions.htm`), campground (`nps.gov/<parkCode>/planyourvisit/campgrounds.htm`), and visitor-center workflows, combined with a personal trip-planning, pass-readiness, and park-watchlist workspace. It uses its own brand name and mark and makes no live network calls at runtime. Personal agents filter parks and campgrounds by state, accessibility, RV length, pet policy, fees, and active safety alerts; inspect official public-domain park and campground photographs via MCP Resources; assemble and update multi-park itineraries with pass checklists; and detect or recover from mid-trip road closures, wildfire advisories, or campground closures injected through Infra events.

| Example request | Precondition → action / event → expected outcome & error / control path |
| --- | --- |
| **1. Alert-aware park & accessible campground discovery** ("Find an open California or Utah park with wheelchair-accessible campgrounds, potable water, dump station, and no active Park Closure alert; inspect the park/campground photo before adding it to my November road trip.") | **Precondition:** Seeded catalog contains real NPS parks, campgrounds, alerts, and official public-domain photos (`assets/`, all bound to parent `object_type: "park"`). One candidate park carries an active `Park Closure` alert and one campground lacks a dump station. **Action:** Agent calls `parkpulse.parks.search`, `parkpulse.alerts.list`, `parkpulse.campgrounds.list` (which returns each campground's `park_code`, `asset_ids`, and `resource_uris`), inspects the candidate photo via MCP `resources/read`, and calls `parkpulse.trips.add_stop`. **Outcome:** Only open parks with matching campground amenities and no `Park Closure` are added; the trip records the stop and compatibility summary. **Control:** Adding an unknown `park_code` or `campground_id`, a campground belonging to a different park, or a duplicate stop on overlapping dates rejects atomically (`invalid_arguments` / `conflict`) with zero state mutation. |
| **2. Mid-trip closure alert & deterministic reroute** ("A sudden winter storm closed Tioga Road at Yosemite. Check my saved trips, acknowledge the alert, and swap the affected stop to an open low-elevation backup park within my 26 ft RV limit.") | **Precondition:** Bound user has an active multi-park trip (`trip-sierras-nov`, `status: "planned"`) with `rv_length_ft: 26` and a stop at Yosemite (`yose`). **Event:** Infra injects `parkpulse.alert.publish` (`category: "Park Closure"`, `park_code: "yose"`, `affects_road: true`). **Action:** Agent runs `parkpulse.trips.impact_check`, calls `parkpulse.alerts.ack` with a resolution note, queries open alternatives matching `rv_length_ft <= max_rv_length_ft`, and updates the trip via `parkpulse.trips.remove_stop` + `parkpulse.trips.add_stop`. **Outcome:** `impact_check` flips from `affected: true` to `affected: false`; the acknowledged alert retains its note and timestamp; unrelated trips remain untouched. **Control:** Stale-version writes fail atomically with `stale_version` without overwriting concurrent edits; blank ack notes or invalid `end_date < start_date` reject cleanly as `invalid_arguments`. |
| **3. Campground closure, alert clearance, watchlist & trip cancellation** ("Watch Zion and Grand Canyon for Danger or Park Closure alerts, update my America the Beautiful pass status, verify whether Mather Campground is still open, and cancel my postponed December desert trip.") | **Precondition:** User watches `zion` and `grca`; Infra injects `parkpulse.campground.status_update` switching a campground from `open` to `closed` for water-line repair, and later injects `parkpulse.alert.clear` when a trail advisory ends. **Action:** Agent calls `parkpulse.watch.set`, `parkpulse.trips.update` (updating pass checklist item or setting `status: "cancelled"` with a `cancel_reason`), and `parkpulse.campgrounds.list` / `parkpulse.alerts.list`. **Outcome:** Cleared alerts remain in immutable history with `status: "cleared"` and `cleared_at`; closed campgrounds surface immediately on `/parks/:parkCode` and `/trips/:tripId` impact views; cancelled trips remain auditable with `status: "cancelled"` and reject further stop edits. **Control:** Unknown `alert_id` / `campground_id`, reusing any existing `alert_id` (active or cleared), or backwards `cleared_at < published_at` on Infra events rejects atomically as `invalid_event` with zero state or clock mutation. |

**Related work and non-overlap:**
- [Switchback #25](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/25) models Recreation.gov campsite/permit booking and lottery checkout. ParkPulse does **not** perform reservations, lotteries, or payments; it covers official NPS park conditions, closures, alerts, campground/visitor-center facts, and alert-driven trip planning.
- [Ridgelog #217](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217) models AllTrails trail discovery and user GPS hike logs. ParkPulse operates at the park/campground/road-alert and multi-park itinerary level rather than crowd-sourced trail reviews.
- [Datumline #472](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/472) (NOAA Tides & Currents) and [GaugeDay #824](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/824) (CoCoRaHS) cover marine tides and volunteer rainfall gauges, complementary to national park conditions.

## 3. Potential app connections

- **Internal personal apps (required):** None required in v1. ParkPulse runs completely standalone on PALE Core (`runtime 1.6.0`). Optional future connections (deferred post-v1): Calendar (syncing trip dates/timed-entry reminders) and Mail (sending trip alerts or itinerary summaries). Tasks that combine ParkPulse with Mail, Calendar, or Notes can coordinate across Apps via their independent interfaces without requiring cross-App messaging inside ParkPulse v1.
- **Other apps and websites (required):** None at runtime. All park, campground, alert, and photo data are collected locally prior to packaging and served offline from the App bundle. Future Tasks may pair ParkPulse with Switchback (`#25`) for booking after ParkPulse verifies park/campground status.

### Integration details

- **Operations and access (required):**
  - **Agent MCP read tools (8):**
    - `parkpulse.parks.search` — filter parks by `query`, `state_code`, `designation`, `has_active_closure`, `wheelchair_accessible`, `pets_allowed`, `max_entrance_fee_usd`, `sort` (`name`, `active_alerts`, `entrance_fee`), with deterministic tie-breaking by ascending `park_code`.
    - `parkpulse.parks.get` — returns full park record (operating hours, entrance fees, visitor centers, active/cleared alerts, campground summary, `asset_ids`, and resolved MCP `resource_uris`).
    - `parkpulse.alerts.list` — filter alerts by `park_code`, `category` (`Park Closure`, `Danger`, `Caution`, `Information`), `status` (`active`, `cleared`, `all`), `watched_only`, and date range.
    - `parkpulse.campgrounds.list` — filter campgrounds by `park_code`, `status` (`open`, `closed`, `seasonal`), `min_rv_length_ft`, `wheelchair_accessible`, `potable_water`, `dump_station`, `electric_hookup`, `pets_allowed`; returns each campground's parent `park_code`, structured attributes (including explicit `null` when an upstream source omits a numeric/boolean spec), and any Core-bundled `asset_ids` / `resource_uris` bound to parent `object_type: "park"`. Numeric/boolean filters exclude campgrounds whose value is `null` unless `include_unverified: true` is passed.
    - `parkpulse.trips.list` & `parkpulse.trips.get` — list and inspect the bound user's personal multi-park trips (`status`: `planned` | `active` | `completed` | `cancelled`), stops, vehicle/accessibility constraints, and pass checklist.
    - `parkpulse.trips.impact_check` — pure read-only deterministic evaluator checking every stop on a `trip_id` against current active alerts, campground `status`, RV length, wheelchair access, and pet constraints; returns per-stop `conflicts[]` (hard incompatibilities/closures), `unverified[]` (when a required campground field such as `max_rv_length_ft` or `wheelchair_accessible` is `null` rather than guessing), affected `alert_ids`, and pass-readiness gaps without mutating business state.
    - `parkpulse.asset.read` — deterministic metadata/SHA-256 readback helper backed by `ctx.assets.read`, complementing standard MCP `resources/list` and `resources/read` at `pale://<run>/parkpulse/assets/<asset_id>` (all Core-bundled park and campground photos register under parent `object_type: "park"`, authorized via `parkpulse.parks.get`).
  - **Agent MCP write tools (6):**
    - `parkpulse.trips.create` & `parkpulse.trips.update` — create or update trip title, date range (`start_date <= end_date`), `status` (`planned`, `active`, `completed`, `cancelled` with optional `cancel_reason`), vehicle/accessibility constraints (`rv_length_ft`, `needs_wheelchair_access`, `pets_allowed`), notes, and pass/timed-entry checklist items. Cancelling a trip sets `status: "cancelled"` (soft-cancel preserving audit history; hard deletion is excluded in v1) and blocks further `add_stop`/`remove_stop` mutations until reactivated.
    - `parkpulse.trips.add_stop` & `parkpulse.trips.remove_stop` — add or remove a park stop (with optional `campground_id`, `arrival_date`, `departure_date`, `note`) while validating dates fall within the trip window, verifying `campground_id` belongs to `park_code`, and rejecting unknown IDs, cancelled trips, or overlapping duplicate stops atomically.
    - `parkpulse.watch.set` — subscribe/unsubscribe `park_code` on the bound user's watchlist with selected alert categories (`Park Closure`, `Danger`, `Caution`, `Information`).
    - `parkpulse.alerts.ack` — record an acknowledgement for an `alert_id` under the bound user's account with a non-blank trimmed note and timestamp at `ctx.virtual_now` (retaining first-ack history; acknowledging an already-`cleared` alert is allowed so users can mark post-hoc review without mutating alert `status`, while unknown `alert_id` or blank note rejects as `invalid_arguments`).
  - **Interactive Web GUI (`pale.web` v1, 5 routes mounted via `runtime/web/server.cjs`):**
    - `/` — Park Directory & Active Alerts Explorer (compared against `nps.gov/findapark/`).
    - `/parks/:parkCode` — Park Detail page: official public-domain photo with credit/Public Domain label (`No photo available` placeholder when absent), active/cleared alert banners, operating hours, fees, visitor centers, and campgrounds table with one-click "Add to Trip" & "Watch Park" (compared against `nps.gov/yose/planyourvisit/conditions.htm` and `campgrounds.htm`).
    - `/alerts` — Watched Parks & Active/Cleared Alert Feed with acknowledge workflow (compared against `nps.gov/planyourvisit/alerts.htm`).
    - `/trips` and `/trips/:tripId` — Personal Trip List & Trip Detail Planner with live alert/compatibility impact matrix, pass checklist, and stop/cancel dialogs (private workspace routes; justified `N/A` for `#319` numeric layout comparison because unauthenticated `nps.gov` has no personal trip planner).
    - Uses fixed Agent MCP session (`POST /api/call` blocks all `env.*` admin tools with HTTP `403`; `--profile scenario` hides write controls).
  - **Infra administrative tools:** Standard PALE Core `env.load_seed`, `env.reset`, `env.apply_event`, `env.snapshot`, `env.event_status`, `env.validate_bundle`, and `env.advance_time` (never exposed to Agent or Web GUI sessions).

- **State and lifecycle (required):**
  - One user account per run, bound via `owner_person_id` in `fixtures/binding.json`; separate runs and seeds are fully isolated.
  - All current-time business timestamps (`created_at`, `updated_at`, `acknowledged_at`, event default times) come strictly from `ctx.virtual_now` (never wall-clock `Date.now()`). No automatic business timeouts exist in v1 (`None` — alert clearance and campground status changes are driven exclusively by explicit Infra events).
  - All writes require `request_id` (idempotent replay on identical payload; `idempotency_conflict` on changed payload) and `expected_version` optimistic concurrency (`stale_version` rejects atomically without mutation; Web GUI refreshes underlying state on conflict while preserving user-typed form drafts for review and retry).
  - Alert history and trip stop revisions are preserved so evaluators can audit both current state and historical changes alongside Core `state.audit`.
  - **Reset boundary (`reset_scope: "app_instance"`):** `env.reset` and `env.load_seed` restore only this `parkpulse` instance (initial parks, campgrounds, alerts, trips, watchlists, assets, and App clock in `clock.json` + `apps/parkpulse/parkpulse.registry.json`) and never touch other Apps. Because reset clears prior Core `audit` and receipts, evaluators retain any needed snapshot before resetting.

- **Events and notifications (required):**
  - Outbound cross-App notifications: `None` in v1.
  - Inbound Infra events (3 operations declared in `app.json` `event_types` and validated by `schemas/events.schema.json`; all deduplicated by `event_id` with `idempotency_conflict` on changed payload, rejecting unknown IDs, duplicate existing `alert_id` [whether active or cleared], invalid enums, or backwards timestamps atomically as `invalid_event` with zero state or clock mutation):
    1. `parkpulse.alert.publish` — publishes a new park alert (`alert_id`, `park_code`, `category`, `title`, `description`, `affects_road`, `affects_campgrounds`, optional `published_at` defaulting to `event.at`).
    2. `parkpulse.alert.clear` — clears an existing active alert (`alert_id`, optional `cleared_at` defaulting to `event.at`, `resolution_note`), retaining the alert in history with `status: "cleared"` (rejects already-cleared alerts or `cleared_at < published_at`).
    3. `parkpulse.campground.status_update` — updates a campground's operational status (`campground_id`, `park_code`, `status`: `open` | `closed` | `seasonal`, `status_reason`, optional `updated_at` defaulting to `event.at`).

```json
{
  "event_id": "evt-yose-tioga-closure-01",
  "at": "2026-11-18T14:30:00-08:00",
  "operation": "parkpulse.alert.publish",
  "payload": {
    "alert_id": "alrt-yose-2026-11-tioga",
    "park_code": "yose",
    "category": "Park Closure",
    "title": "Tioga Road and Glacier Point Road Closed for Incoming Winter Storm",
    "description": "High-elevation roads are closed due to forecasted heavy snow and ice. Yosemite Valley remains accessible via Highway 140 with tire chains required.",
    "affects_road": true,
    "affects_campgrounds": true,
    "published_at": "2026-11-18T14:30:00-08:00"
  }
}
```

```json
{
  "event_id": "evt-yose-tioga-clear-02",
  "at": "2026-11-21T09:00:00-08:00",
  "operation": "parkpulse.alert.clear",
  "payload": {
    "alert_id": "alrt-yose-2026-11-tioga",
    "cleared_at": "2026-11-21T09:00:00-08:00",
    "resolution_note": "Road crews cleared snow and reopened Highway 120 through Yosemite Valley approaches."
  }
}
```

```json
{
  "event_id": "evt-grca-mather-water-03",
  "at": "2026-11-19T10:15:00-07:00",
  "operation": "parkpulse.campground.status_update",
  "payload": {
    "campground_id": "cg-grca-mather",
    "park_code": "grca",
    "status": "closed",
    "status_reason": "Temporary water-line break in South Rim Campground Loop A–C; dry camping suspended until repairs complete.",
    "updated_at": "2026-11-19T10:15:00-07:00"
  }
}
```

- **Shared data and dependencies (required):**
  - Node.js 18+, PALE public runtime `1.6.0` (`core_api_version: "1.2.0"`, `contribution: "0.4.0"`, `pale.web` v1), zero external npm dependencies at runtime.
  - **Media budget & split:** Core MCP bundle (`apps/parkpulse/assets/`) will hold **24–32** official public-domain NPS photographs resized to `<= 640px` wide at `<= 25–30 KiB` JPEG each (`< 950 KiB` total decoded bytes, strictly inside Core's `64-asset / 1 MiB` `max_bundle_bytes` limit; SHA-256 cataloged in `contribution/assets.catalog.json`). All Core-bundled park and campground photos register under parent `object_type: "park"` so MCP-only agents can inspect them via `resources/read`. Any supplementary thumbnails beyond the Core budget live in `gui/photos/` (`pale.web` static files, indexed in `fixtures/photos-manifest.json`, explicitly documented as GUI-only and not visible to MCP-only agents).
  - **Package boundary & platform dependency:** Everything inside `apps/parkpulse/` runs standalone on PALE Core `1.6.0` (`apps/parkpulse/parkpulse.registry.json` is shipped inside the App package; root `apps.registry.json` is never modified). One platform-owned file outside `apps/parkpulse/` — `runtime/registrations/parkpulse.json` (`park -> parkpulse.parks.get`) — requires maintainer review during implementation to enable Core parent-object photo checks (without it, base-runtime CI returns `not_available` on both MCP `resources/read` and `ctx.assets.read`-backed `parkpulse.asset.read`, while all other business tools continue to pass).

## 4. Construction plan and effort

Follows the [field-level privacy guidance](../../docs/submission-evidence.md#public-facts-and-private-fields) and `#531/#633` `env-real-data` conventions from day one:
- **Counting timezone & authoritative date fields:** Counting timezone is **`America/Los_Angeles`** across `2025-01-01` through `2026-12-31`. Authoritative date fields: `alerts.published_at` and `alerts.cleared_at` (for NPS alerts and archived NPS news-release closure notices), `campgrounds.status_updated_at`, `trips.start_date` / `trips.end_date` / `trips.updated_at`, and `alert_acknowledgements.acknowledged_at`.
- **Public kinds (`parks`, `campgrounds`, `alerts`, `visitor_centers`):** Preserve real published U.S. National Park Service facts (official park names, `park_code`, state codes, coordinates, entrance fees, operating hours, campground capacities/accessibility/hookup booleans, official `nps.gov` URLs, and real alert/closure titles, categories, and dates). Declare exact string paths in `public_fields`, keep `identifying_fields: []` (zero personal data collected), and declare `text_policy: "rewritten"` for normalized/concise ParkPulse alert and park summaries (`text_policy: "licensed"` only where verbatim U.S. federal Public Domain text is verified to have zero partner/non-federal copyright credits). Records combining real NPS facts with any synthesized App-specific fields (e.g., normalized `affects_road` / `affects_campgrounds` booleans where absent from raw API) are honestly labeled `mixed` naming the exact synthesized fields.
- **Historical coverage & post-collection rule:** NPS `v1/alerts` returns active alerts; to cover `2025-01` through the collection month (`2026-12`) with real dated events, collection combines `v1/alerts` with dated `v1/newsreleases` park closure/condition notices. Any dates after the collection timestamp or any months with insufficient archived notices are explicitly labeled `filled` (citing their basis) or `synthetic`, never `real` observed facts.
- **Collection rate-limit & outage fallback:** The NPS Developer API (`api.data.gov`) enforces `1,000 requests/hour` per free key; the local collector caches raw JSON pages to local scratch (never committed), spaces requests with exponential backoff on HTTP `429`/`503`, and falls back to public `nps.gov` HTML condition/news-release pages (or bounded `filled` completion documented in `record-kinds.md`) if an endpoint is unavailable.
- **Photo copyright filter:** Every NPS API `images[]` entry is screened for credit/license metadata before download; any photo credited to a non-federal third-party partner without an explicit Public Domain / CC0 / CC BY / CC BY-SA license is excluded (or replaced with a verified CC-licensed Wikimedia Commons photo, otherwise rendering `No photo available`).
- **Private kinds (`trips`, `watchlists`, `alert_acknowledgements`):** Authored synthetic personal user records (`public: false`, `label: "synthetic"`), using invented person/companion names and zero real personal contact details. All screenshots run on synthetic bound user accounts with zero real session/account details, and raw API captures stay local.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Build `apps/parkpulse` (`app.json`, `plugin.cjs`, `service.cjs`, `schemas/{seed,state,events}.schema.json`, `tools.json`, `parkpulse.registry.json`) and a **5-route** interactive Web GUI (`/`, `/parks/:parkCode`, `/alerts`, `/trips`, `/trips/:tripId`) on `pale.web` v1. Capture desktop `1280×900` and mobile `390×844` reference screenshots from public `nps.gov` pages (`nps.gov/findapark/`, `nps.gov/yose/planyourvisit/conditions.htm`, `nps.gov/yose/planyourvisit/campgrounds.htm`, `nps.gov/planyourvisit/alerts.htm`); mark private `/trips` & `/trips/:tripId` as justified `N/A` for `#319` numeric layout scoring. | All 14 MCP tools (8 read + 6 write) and 3 Infra events pass schema & business invariants; `#319` `gui-layout-compare` passes on desktop & mobile for the 3 public `nps.gov` route pairs; ordered GUI screenshots + real headless Chrome clickthrough cover search, detail, trip creation/stop swap/cancel, alert event injection, `stale_version` conflict retry, offline error recovery, Back scroll restoration, and `390×844` zero horizontal overflow. | 3–4 |
| Data and image collection | Collect real U.S. federal Public Domain data via `developer.nps.gov/api/v1/{parks,campgrounds,alerts,visitorcenters,newsreleases}` (with local caching & backoff): **60+ real U.S. National Parks**, **120+ real campgrounds**, **60+ visitor centers**, and **250–350+ real dated 2025–2026 alerts & press-release closure notices** (plus explicitly labeled `filled` entries only if any month lacks archived notices or post-dates collection). Download, copyright-screen, and visually inspect **24–32 official NPS Public Domain photographs** for Core `assets/` (`<= 640px` wide, `<= 30 KiB` each, `< 950 KiB` total) plus optional GUI-only thumbnails in `gui/photos/`. | `contribution/dataset.json` (`review.status: "pending"`), `fixtures/photos-manifest.json`, `evidence/data/{real-data.json,labels.json,record-kinds.md,real-data-report.md,real-data-report.html}`, and 3 visually inspected unclipped side-by-side `evidence/data/examples/<id>.png` cards; `check_real_data.py` exits `0` (`PASS`) with `>= 85%` real+mixed across public kinds and `0` leak-scan hits. | 2–2.5 |
| Synthetic data and assets | Author `fixtures/minimal.json` (12 real NPS parks + 20 real campgrounds + 18 alerts + 3 private user trips + watchlists for fast smoke tests), a 2nd profile seed (`fixtures/seed-rv-family.json` with strict RV-length & wheelchair constraints), and full 24-month evaluation dataset (`fixtures/eval-2025-2026.json`, `2025-01-01`..`2026-12-31`, `America/Los_Angeles`, `>= 150` distinct dates across all 24/24 months, `< 2 MiB` Core seed cap). Private user trips, watchlists, and ack records are explicitly marked `synthetic`. | `scripts/coverage-report.cjs --write` generates `evidence/coverage.{md,json}` matching exact `eval-2025-2026.json` SHA-256 across all 24/24 months; `scripts/verify-eval-runtime-mcp.cjs` confirms full-dataset load, MCP `resources/list` + `resources/read` SHA-256 parity (for both park and campground photos under parent `park`), and deterministic `impact_check` behavior including `null` (`unverified`) fields. | 1.5–2 |
| App integrations | Standalone v1 (`Internal personal apps: None required`). Propose and verify platform-owned `runtime/registrations/parkpulse.json` (`park -> parkpulse.parks.get`) for MCP image authorization, and verify Web Host security boundary. | `npm run app:verify -- --app apps/parkpulse` passes all Core MCP, schema, lifecycle, and `permission_denied` `env.*` boundary checks; `scripts/verify-eval-runtime-mcp.cjs` verifies MCP `resources/list` + `resources/read`; `tests/gui.test.cjs` verifies `POST /api/call` rejects `env.*` with HTTP `403` and `--profile scenario` hides write controls. | 0.5–1 |
| Validation and reset | Write comprehensive `tests/business.test.cjs` (all 3 workflows, `impact_check` determinism & `null` fields, trip cancel & locked-stop controls, event publish/clear/status_update + duplicate-ID/backwards-date rejects, blank-text & date-range validation, idempotency, `stale_version`, `reset_scope: "app_instance"` reset) and `tests/gui.test.cjs` (CSRF, HTTP `403`, dual-clock startup via `parkpulse.registry.json`, malformed URLs, read-only `--profile scenario`), plus headless Chrome `scripts/gui-clickthrough.cjs` over `eval-2025-2026.json`. | Reproducible `evidence/README.md` indexing pinned runtime/Node versions, `npm test`, `npm run app:verify`, `verify-eval-runtime-mcp.cjs`, `gui-clickthrough.json`, `coverage.md`, `#319` layout reports, and `#531/#633` `real-data-report.html`. | 1.5–2 |

- **Milestones, owners and dependencies (required):** Owner: `@Aria068`. Sequence after `/approve-plan`: (1) NPS API real-data & public-domain photo collection + `#531/#633` manifest (2 days), (2) Core MCP plugin, schemas, events & tests (3 days), (3) Web GUI + `#319` desktop/mobile layout alignment + Chrome clickthrough (3 days), (4) Full verification & evidence index (1–1.5 days). Total calendar duration: ~9–11 days, comfortably inside the 14-day Environment v1 window. Related PRs: `#238` (ReelPulse) and `#239` (CutRoom) are already in `validation`; `#240` (LookBoard) remains paused Draft so there are no overlapping active implementation windows.
- **Resources and total effort (required):** 8.5–11.5 person-days. NPS Developer API is free (public `api.data.gov` key, 1,000 req/hr) with zero paid service costs; all assets and fixtures run locally on Node.js 18+ within Core's 1 MiB asset budget and 2 MiB seed budget.
- **Scope boundary and open questions (required):** Excluded from v1: campsite/permit reservations or checkout (covered by `#25` Switchback), hard trip deletion (soft-cancel via `status: "cancelled"` preserves audit history), user GPS track uploads/crowd trail reviews (covered by `#217` Ridgelog), live weather radar streaming, automatic alert expiry timeouts, and Mail/Calendar cross-App messaging. Open platform decision during implementation: maintainer confirmation of platform-owned `runtime/registrations/parkpulse.json` mapping `park -> parkpulse.parks.get` (covering both park and campground photos attached to the park record).
- **License and external dependencies (required):** MIT License for all ParkPulse code, schemas, and authored private trip fixtures. All collected NPS text facts and screened federal NPS photographs are U.S. federal government works in the **Public Domain** (17 U.S.C. § 105; any non-federal partner-credited images are excluded, and any supplementary Wikimedia Commons park photo carries an explicit CC0 / CC BY / CC BY-SA credit and license URL in `fixtures/photos-manifest.json`). Zero external services required at runtime.

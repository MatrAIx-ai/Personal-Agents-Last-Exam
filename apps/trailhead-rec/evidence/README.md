# Trailhead Parks & Rec — Delivery Evidence Index

Captured completely offline via `node apps/trailhead-rec/examples/browser-evidence.cjs` using real headless Chromium (`0` page errors, `0` console/CSP errors, Liberation Sans / Arial typography stack, full-page desktop captures at `1440px` width matching `ref-01..03`).

## 1. Reference Platform & Quantitative Layout Comparison (`gui-layout-compare`)

**Reference platform note (change from approved proposal):** The original proposal referenced `portland.gov` municipal park information pages. Under `docs/gui-standard.md` §3 (which requires live business-application pages from a single unified platform rather than informational pages), layout comparison and GUI design were aligned to **Seattle Parks & Recreation on ActiveNet** (`anc.apm.activecommunities.com/seattle`), which provides public, unauthenticated live business views for activity search, activity detail, and facility/resource search on one platform.

Measured via `gui-layout-compare` (`1440×900`, `facts_version: 9`, full-page screenshots on both sides with `shots-app/` and `shots-ref/` committed beside the facts JSONs): **[average 0.72 over 3 page(s) -> pass](layout/report/index.html)** (full breakdown in [`layout/README.md`](layout/README.md) and [`layout/layout-compare.txt`](layout/layout-compare.txt)).

| Workflow | Live ActiveNet Reference (`1440px` full-page) | Trailhead Implemented (`1440px` full-page) | Layout Score |
| --- | --- | --- | ---: |
| **Activity Search (`#/programs`)** | [`ref-01-activity-search.png`](ref-01-activity-search.png) (`anc.apm.activecommunities.com/seattle/activity/search`) | [`01-programs-catalog.png`](01-programs-catalog.png)<br>*Content-width ActiveNet header & green nav bar, `WHEN / WHERE / AGE / ACTIVITY NAME OR NUMBER` search bar with magnifier icon, 3 dropdown filter pills (`All registrations`, `Activities`, `Price`), indented `780px` result rows with record-backed `activity_number` (`#95060`–`#102667`), pin/calendar/clock icons, full-month date ranges from `starts_at`/`ends_at`, 12-hour times, `View fee details` drawer, persistent favorites, `List / Map` pill toggle with offline SVG map, and 4-column footer* | **0.74** |
| **Activity Detail (`#/programs/<id>`)** | [`ref-02-activity-detail.png`](ref-02-activity-detail.png) (`.../activity/search/detail/101189`) | [`01b-program-detail.png`](01b-program-detail.png)<br>*Two-column detail layout with record-backed `#95060` badge, clickable facility link, real-anchored per-program description, Activity meeting dates (`starts_at`–`ends_at`, 12-hour times), 2-column `More Information` key/value grid (`Supervisor`, `Department`, `Number of sessions`, `Registration dates`, capacity, address, prerequisite, waiver), `Notes` box, right-hand `View fee details` card with `Share` row, and 4-column footer* | **0.64** |
| **Resource / Court Search (`#/courts`)** | [`ref-03-facility-search.png`](ref-03-facility-search.png) (`.../reservation/search`) | [`05-courts-bookings.png`](05-courts-bookings.png)<br>*Full-bleed header & green nav bar, `DATE AND TIME` + `CENTER / FACILITY` + keyword bar with navy `Search` button, `Facilities` tab, 3 dropdown filter pills, compact 4-facility thumbnail strip (one photo per facility; credits moved to `#/credits` linked from footer), `Sort by: Name ascending`, Eastern Time (ET) slots with `Facility` tags/type/capacity, and Household Reservations table* | **0.79** |
| **Enrollments & Waitlist (`#/enrollments`)** | **N/A** — ActiveNet My Account / Enrollments requires patron sign-in (omitted per `docs/gui-standard.md` §3) | [`03-enrollments-offer-pending.png`](03-enrollments-offer-pending.png), [`04-enrollments-accepted-transfer.png`](04-enrollments-accepted-transfer.png) | **N/A** |
| **Household & Passes (`#/household`)** | **N/A** — ActiveNet My Account / Household & Passes requires patron sign-in (omitted per `docs/gui-standard.md` §3) | [`02-household-passes.png`](02-household-passes.png) | **N/A** |
| **Mobile Responsive (`390×844`)** | — | [`06-mobile-programs.png`](06-mobile-programs.png) | Verified |

*Navigation, dropdown & persistence checks:* Direct hash routes (`#/programs`, `#/programs/<id>`, `#/courts`, `#/enrollments`, `#/household`, `#/credits`), dropdown value retention on change, favorite persistence across `Page.reload()`, and browser Back/Forward (`history.back()` / `history.forward()` via `history.pushState`) are verified automatically in `examples/browser-evidence.cjs` with `0` page errors and `0` console/CSP errors.

## 2. Real-Data Bulk Sourcing, Proposal Delta & Dataset Coverage (`examples/coverage-report.cjs`)

- **Real-data bulk sourcing (change from approved proposal baseline `proposals/environment/trailhead-rec.md:76`):** The approved proposal originally specified 100% synthetic records with zero municipal catalog collection (`Data and image collection: N/A`). In accordance with `docs/submission-evidence.md:35` and `docs/app-contribution.md:119`, real anonymized records from **Seattle Parks & Recreation ActiveNet** (`anc.apm.activecommunities.com/seattle/rest/activities/list`, `.../rest/activity/detail/<id>`, `.../rest/reservation/resource`) now form the bulk of the dataset — **272 of 364 records (`74.7%`)** in `fixtures/full-window.json` and **39 of 68 records (`57.4%`)** in `fixtures/minimal.json`. Raw source JSON responses (`395` unique retrieved activities plus facility listings) are retained locally off-repo per `docs/gui-standard.md:23`; every place, facility, and instructor name is anonymized into Exampleton (`0` real-name leaks). Only the household's own records (`members`, `passes`, `enrollments`, `court_bookings`, `court_slots`) and archival `2025-01..2026-07` dates that the public ActiveNet catalog no longer publishes are synthesized.
- **Real share by record kind (`fixtures/full-window.json`, reported verbatim by `examples/coverage-report.cjs`):**
  - `facilities`: **4 / 4 (`100.0%` real)**
  - `programs`: **268 / 275 (`97.5%` real)** (`7` synthetic archival programs cover `2025-01..2026-07`)
  - `members`: `0 / 3` (`0%` — household account)
  - `passes`: `0 / 3` (`0%` — household account)
  - `enrollments`: `0 / 14` (`0%` — household account)
  - `court_slots`: `0 / 41` (`0%` — synthetic court availability)
  - `court_bookings`: `0 / 27` (`0%` — household account)
  - *(In `fixtures/minimal.json`: `facilities` **4/4 = 100%**, `programs` **35/35 = 100%**, overall **39/68 = 57.4%**.)*
- **Real share by month (`fixtures/full-window.json`, `real_share_by_month` in `examples/coverage-report.cjs`):**
  - `2026-08`: **112 / 115 (`97.4%`)**, `2026-09`: **108 / 111 (`97.3%`)**, `2026-10`: **11 / 13 (`84.6%`)**, `2026-11`: **29 / 55 (`52.7%`)**, `2026-12`: **8 / 10 (`80.0%`)**.
  - `2025-01` through `2026-07`: `0%` real (public ActiveNet no longer lists pre-August 2026 seasons; synthetically completed for 24/24 full-window coverage).
- **Basis:** One authoritative timestamp per record in UTC (`programs.full_refund_cutoff_at`, `enrollments.created_at`, `court_slots.starts_at`, `court_bookings.starts_at`, `passes.expires_at`), covering `2025-01-01..2026-12-31`.
- **Full-window dataset (`fixtures/full-window.json`):** `24/24` months covered, `0` empty months, `0` year-over-year 2025/2026 twin repeats, and all court slots scheduled within daytime Eastern park hours (`08:00–20:00 ET`).
- **Without `*-fw-*` series:** On the same one-date-per-record basis (`examples/coverage-report.cjs`), coverage is **13 of 24 months** without every `*-fw-*` record across all collections (`full_window_without_fw_series`).
